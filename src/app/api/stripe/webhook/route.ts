import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import Stripe from 'stripe';
import { getStripe } from '@/lib/stripe/config';
import { createClient } from '@supabase/supabase-js';

// Use service role key for webhook to bypass RLS
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  const body = await request.text();
  const headersList = await headers();
  const signature = headersList.get('stripe-signature');

  if (!signature) {
    console.error('❌ Webhook: No signature found in headers');
    return NextResponse.json({ error: 'No signature' }, { status: 400 });
  }

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.error('❌ Webhook: STRIPE_WEBHOOK_SECRET not configured');
    return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 500 });
  }

  let event: Stripe.Event;

  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
    console.log(`✅ Webhook: Event verified - ${event.type}`);
  } catch (err) {
    const error = err as Error;
    console.error('❌ Webhook signature verification failed:', error.message);
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Handle the event
  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        console.log(`📦 Checkout session completed: ${session.id}, payment_status: ${session.payment_status}`);
        
        if (session.payment_status === 'paid' && session.metadata) {
          const { userId, credits } = session.metadata;
          const creditsToAdd = parseFloat(credits);
          console.log(`💳 Processing payment for user ${userId}, adding ${creditsToAdd} credits`);

          // Update user credits
          const { data: profile, error: fetchError } = await supabaseAdmin
            .from('user_profiles')
            .select('credits')
            .eq('id', userId)
            .single();

          if (fetchError) {
            console.error(`❌ Error fetching profile for user ${userId}:`, fetchError);
          }

          if (profile) {
            const currentCredits = parseFloat(profile.credits.toString());
            const newCredits = currentCredits + creditsToAdd;
            console.log(`📊 Current credits: ${currentCredits}, New credits: ${newCredits}`);
            
            const { error: updateError } = await supabaseAdmin
              .from('user_profiles')
              .update({ credits: newCredits })
              .eq('id', userId);

            if (updateError) {
              console.error(`❌ Error updating credits for user ${userId}:`, updateError);
            } else {
              console.log(`✅ Successfully updated credits for user ${userId}`);
            }
          } else {
            console.error(`❌ Profile not found for user ${userId}`);
          }

          // Update payment transaction
          const { error: txError } = await supabaseAdmin
            .from('payment_transactions')
            .update({
              status: 'completed',
              stripe_payment_intent_id: session.payment_intent as string,
              completed_at: new Date().toISOString(),
            })
            .eq('stripe_session_id', session.id);

          if (txError) {
            console.error(`❌ Error updating transaction for session ${session.id}:`, txError);
          } else {
            console.log(`✅ Transaction updated for session ${session.id}`);
          }

          console.log(`✅ Added ${creditsToAdd} credits to user ${userId}`);
        } else {
          console.log(`⚠️ Payment not completed or missing metadata. Status: ${session.payment_status}`);
        }
        break;
      }

      case 'checkout.session.expired': {
        const session = event.data.object as Stripe.Checkout.Session;
        
        // Mark transaction as failed
        await supabaseAdmin
          .from('payment_transactions')
          .update({ status: 'failed' })
          .eq('stripe_session_id', session.id);
        break;
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        
        // Handle refund - deduct credits
        const { data: transaction } = await supabaseAdmin
          .from('payment_transactions')
          .select('user_id, credits_added')
          .eq('stripe_payment_intent_id', charge.payment_intent as string)
          .single();

        if (transaction) {
          const { data: profile } = await supabaseAdmin
            .from('user_profiles')
            .select('credits')
            .eq('id', transaction.user_id)
            .single();

          if (profile) {
            const newCredits = Math.max(
              0,
              parseFloat(profile.credits.toString()) - parseFloat(transaction.credits_added.toString())
            );
            
            await supabaseAdmin
              .from('user_profiles')
              .update({ credits: newCredits })
              .eq('id', transaction.user_id);
          }

          await supabaseAdmin
            .from('payment_transactions')
            .update({ status: 'refunded' })
            .eq('stripe_payment_intent_id', charge.payment_intent as string);
        }
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    const error = err as Error;
    console.error('Webhook handler error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

