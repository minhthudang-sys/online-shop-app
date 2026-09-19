import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { stripe } from '@/lib/stripe'
import { recordPaidOrder } from '@/lib/orders'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error('STRIPE_WEBHOOK_SECRET is not set')
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 })
  }

  const signature = request.headers.get('stripe-signature')
  if (!signature) {
    return NextResponse.json({ error: 'Missing Stripe-Signature header' }, { status: 400 })
  }

  // Signature verification needs the exact bytes Stripe sent, so read the raw
  // text body. Never request.json().
  const body = await request.text()

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (event.type !== 'checkout.session.completed') {
    return NextResponse.json({ received: true, result: 'ignored' })
  }

  try {
    const result = await recordPaidOrder(event.data.object)
    return NextResponse.json({ received: true, result })
  } catch (error) {
    // 500 makes Stripe retry, which is right for transient failures.
    // Log only safe fields: a Drizzle query error's message and params carry
    // the customer's email.
    const err = error as { name?: string; code?: string; cause?: { code?: string } }
    console.error('Failed to record order for event', event.id, {
      name: err?.name,
      code: err?.code ?? err?.cause?.code,
    })
    return NextResponse.json({ error: 'Failed to record order' }, { status: 500 })
  }
}
