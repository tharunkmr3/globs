import Stripe from 'stripe';

// Server-only Stripe configuration
// DO NOT import this file in client components!
// Use constants from './constants.ts' instead

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe {
  if (!stripeInstance) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error('STRIPE_SECRET_KEY is not set in environment variables');
    }
    
    stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2025-09-30.clover',
      typescript: true,
    });
  }
  
  return stripeInstance;
}

// For backward compatibility
export const stripe = getStripe();

// Re-export constants for convenience
export { CREDIT_PACKAGES, CREDITS_PER_DOLLAR } from './constants';

