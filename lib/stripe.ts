import Stripe from 'stripe'

const secretKey = process.env.STRIPE_SECRET_KEY
if (!secretKey) {
  throw new Error('STRIPE_SECRET_KEY is not set')
}

// Server-only. Import this from server code (Server Actions, Route
// Handlers) and never from a client component.
export const stripe = new Stripe(secretKey)
