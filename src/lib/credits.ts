import { createClient } from '@/lib/supabase/client';
import { createClient as createServerClient } from '@/lib/supabase/server';

export interface ApiCost {
  api_name: string;
  cost_per_request: number;
  description: string;
}

/**
 * Get the cost for a specific API
 * Can be called from client or server
 */
export async function getApiCost(apiName: string, serverMode: boolean = false): Promise<number | null> {
  const supabase = serverMode ? await createServerClient() : createClient();
  
  console.log('💰 getApiCost called for:', apiName);
  
  const { data, error } = await supabase
    .from('api_costs')
    .select('cost_per_request')
    .eq('api_name', apiName)
    .eq('is_active', true)
    .single();

  if (error || !data) {
    console.error('❌ Error fetching API cost:', { apiName, error });
    return null;
  }

  const cost = parseFloat(data.cost_per_request.toString());
  console.log('✅ API cost found:', { apiName, cost });
  
  return cost;
}

/**
 * Get all active API costs
 */
export async function getAllApiCosts(): Promise<ApiCost[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('api_costs')
    .select('api_name, cost_per_request, description')
    .eq('is_active', true)
    .order('api_name');

  if (error || !data) {
    console.error('Error fetching API costs:', error);
    return [];
  }

  return data.map(item => ({
    ...item,
    cost_per_request: parseFloat(item.cost_per_request.toString()),
  }));
}

/**
 * Check if user has enough credits for an API call
 * Server-side function - uses server client to bypass RLS
 */
export async function hasEnoughCredits(
  userId: string,
  apiName: string
): Promise<{ hasCredits: boolean; currentCredits: number; requiredCredits: number }> {
  const supabase = await createServerClient();

  console.log('🔍 hasEnoughCredits called with:', { userId, apiName });

  const [costResult, profileResult] = await Promise.all([
    getApiCost(apiName, true), // Use server mode
    supabase
      .from('user_profiles')
      .select('credits')
      .eq('id', userId)
      .single(),
  ]);

  console.log('📊 API cost result:', costResult);
  console.log('👤 Profile result:', profileResult);

  if (profileResult.error) {
    console.error('❌ Error fetching profile:', profileResult.error);
  }

  const cost = costResult || 0;
  const currentCredits = profileResult.data
    ? parseFloat(profileResult.data.credits.toString())
    : 0;

  console.log('💵 Final values:', { currentCredits, cost, hasEnough: currentCredits >= cost });

  return {
    hasCredits: currentCredits >= cost,
    currentCredits,
    requiredCredits: cost,
  };
}

/**
 * Deduct credits from user account and log the transaction
 * Server-side only function
 */
export async function deductCredits(
  userId: string,
  apiName: string,
  requestDetails?: Record<string, unknown>
): Promise<{ success: boolean; newBalance: number; error?: string }> {
  const supabase = await createServerClient();

  console.log('💳 deductCredits called for user:', userId, 'apiName:', apiName);

  // Get API cost (use server mode)
  const cost = await getApiCost(apiName, true);
  if (!cost) {
    console.error('❌ API cost not found for:', apiName);
    return { success: false, newBalance: 0, error: 'API cost not found' };
  }
  
  console.log('💰 Cost to deduct:', cost);

  // Get current credits
  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .select('credits')
    .eq('id', userId)
    .single();

  console.log('👤 Profile fetch result:', { profile, error: profileError });

  if (profileError || !profile) {
    console.error('❌ User profile not found');
    return { success: false, newBalance: 0, error: 'User profile not found' };
  }

  const currentCredits = parseFloat(profile.credits.toString());
  console.log('💵 Current credits:', currentCredits);

  if (currentCredits < cost) {
    console.error('❌ Insufficient credits for deduction');
    return {
      success: false,
      newBalance: currentCredits,
      error: 'Insufficient credits',
    };
  }

  const newBalance = currentCredits - cost;
  console.log('📉 New balance will be:', newBalance);

  // Update credits
  const { error: updateError } = await supabase
    .from('user_profiles')
    .update({ credits: newBalance })
    .eq('id', userId);

  if (updateError) {
    console.error('❌ Error updating credits:', updateError);
    return { success: false, newBalance: currentCredits, error: updateError.message };
  }

  console.log('✅ Credits updated successfully');

  // Log transaction
  const { error: txError } = await supabase.from('credit_transactions').insert({
    user_id: userId,
    api_name: apiName,
    credits_used: cost,
    request_details: requestDetails || null,
  });

  if (txError) {
    console.warn('⚠️ Error logging transaction:', txError);
  }

  console.log('✅ Credit deduction complete. New balance:', newBalance);
  return { success: true, newBalance };
}

/**
 * Get user's credit transaction history
 */
export async function getCreditHistory(userId: string, limit = 50) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('credit_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching credit history:', error);
    return [];
  }

  return data;
}

/**
 * Get user's payment transaction history
 */
export async function getPaymentHistory(userId: string, limit = 50) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('payment_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching payment history:', error);
    return [];
  }

  return data;
}

