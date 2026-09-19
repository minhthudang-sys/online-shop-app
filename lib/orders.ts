import { getPayload, ValidationError } from 'payload'
import config from '@payload-config'
import type Stripe from 'stripe'

export type RecordResult = 'created' | 'duplicate' | 'ignored'

// Payload reports a unique-index violation as a ValidationError whose path is
// the field name, or the raw column name when it cannot map the constraint.
function isDuplicateSessionError(error: unknown): boolean {
  return (
    error instanceof ValidationError &&
    (error.data?.errors ?? []).some(
      (e) => e.path === 'stripeSessionId' || e.path === 'stripe_session_id',
    )
  )
}

export async function recordPaidOrder(
  session: Stripe.Checkout.Session,
): Promise<RecordResult> {
  if (session.payment_status !== 'paid') return 'ignored'

  const productId = session.metadata?.productId
  const productName = session.metadata?.productName
  if (
    !productId ||
    !productName ||
    session.amount_total == null ||
    !session.currency
  ) {
    console.warn('Ignoring checkout session without our order metadata', session.id)
    return 'ignored'
  }

  const payload = await getPayload({ config })

  // overrideAccess: true is intentional. The orders collection denies every
  // API/UI create; this signature-verified webhook is its only writer.
  const existing = await payload.find({
    collection: 'orders',
    where: { stripeSessionId: { equals: session.id } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (existing.totalDocs > 0) return 'duplicate'

  try {
    await payload.create({
      collection: 'orders',
      overrideAccess: true,
      data: {
        stripeSessionId: session.id,
        status: 'paid',
        productId,
        productName,
        quantity: 1,
        amountTotal: session.amount_total,
        currency: session.currency,
        customerEmail: session.customer_details?.email ?? undefined,
      },
    })
    return 'created'
  } catch (error) {
    // The unique index is the real guarantee. Two racing deliveries can both
    // pass the check above; the loser lands here and is a harmless duplicate.
    if (isDuplicateSessionError(error)) return 'duplicate'
    throw error
  }
}
