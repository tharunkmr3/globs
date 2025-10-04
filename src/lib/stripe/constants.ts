// Client-safe Stripe constants
// This file can be imported in both client and server components

export const CREDIT_PACKAGES = [
  {
    name: '$5 Package',
    amount: 500, // cents
    credits: 500,
    // priceId: 'price_1SEamjCogcdL0jP7WxIqWy0I'
    priceId: 'price_1SEakPE6KpnlYqXgKsvbiGik',
  },
  {
    name: '$10 Package',
    amount: 1000, // cents
    credits: 1000,
    priceId: 'price_1SEakPE6KpnlYqXgA0GAbu7U',
    popular: true,
  },
  {
    name: '$20 Package',
    amount: 2000, // cents
    credits: 2000,
    priceId: 'price_1SEakQE6KpnlYqXgfnV0Kl2x',
  },
] as const;

export const CREDITS_PER_DOLLAR = 100;

