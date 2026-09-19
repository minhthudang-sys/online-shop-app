'use server'

import { redirect } from 'next/navigation'
import { CURRENCY } from '@/lib/format'
import { getProductById } from '@/lib/products'
import { stripe } from '@/lib/stripe'

// Server Actions are public POST endpoints: treat formData as untrusted.
// The only thing read from the browser is productId. The price, name and
// currency all come from Payload, never from the form.
export async function buyNow(formData: FormData): Promise<void> {
  const raw = formData.get('productId')
  const id = typeof raw === 'string' ? Number(raw) : NaN
  if (!Number.isInteger(id) || id <= 0) redirect('/')

  const product = await getProductById(id)
  if (!product) redirect('/')
  if (!product.inStock) redirect(`/products/${product.slug}`)

  const siteUrl = process.env.SITE_URL?.replace(/\/+$/, '')
  if (!siteUrl) throw new Error('SITE_URL is not set')

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    // Card only, so payment_status is always 'paid' at checkout.session.completed (delayed payment methods are out of scope).
    payment_method_types: ['card'],
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: CURRENCY.toLowerCase(),
          unit_amount: product.priceInCents,
          product_data: { name: product.name },
        },
      },
    ],
    // Set by us, echoed back by the signature-verified webhook.
    metadata: { productId: String(product.id), productName: product.name },
    success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl}/products/${product.slug}`,
  })

  if (!session.url) throw new Error('Stripe did not return a Checkout URL')

  // redirect() throws, so it stays outside any try/catch.
  redirect(session.url)
}
