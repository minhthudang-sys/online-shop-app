import { randomUUID } from 'node:crypto'
import Stripe from 'stripe'

export function newSessionId(): string {
  return `cs_test_e2e_${randomUUID().replace(/-/g, '')}`
}

type Overrides = {
  id?: string
  type?: string
  payment_status?: 'paid' | 'unpaid'
  amount_total?: number
  currency?: string
  email?: string | null
  metadata?: Record<string, string>
}

export function buildCheckoutCompletedEvent(overrides: Overrides = {}) {
  return {
    id: `evt_test_e2e_${randomUUID().replace(/-/g, '')}`,
    object: 'event',
    type: overrides.type ?? 'checkout.session.completed',
    data: {
      object: {
        id: overrides.id ?? newSessionId(),
        object: 'checkout.session',
        payment_status: overrides.payment_status ?? 'paid',
        amount_total: overrides.amount_total ?? 1490,
        currency: overrides.currency ?? 'usd',
        customer_details: {
          email: overrides.email === undefined ? 'buyer@example.com' : overrides.email,
        },
        metadata: overrides.metadata ?? {
          productId: '4',
          productName: 'House Blend — Drip Coffee',
        },
      },
    },
  }
}

// Signs the exact bytes that get sent, the way Stripe does.
export function signedRequest(event: object, opts: { secret?: string } = {}) {
  const secret = opts.secret ?? process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) throw new Error('STRIPE_WEBHOOK_SECRET is not set')
  const payload = JSON.stringify(event)
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret })
  return {
    data: payload,
    headers: {
      'content-type': 'application/json',
      'stripe-signature': signature,
    },
  }
}
