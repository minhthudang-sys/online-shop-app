import Link from "next/link";
import { Box } from "@/components/box";
import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Thank you — TWOGATHER" };

// Deliberately static. Reaching this page proves nothing about payment: it
// reads no query params and no database, and never claims the order is paid.
// Paid orders exist only because the signature-verified Stripe webhook made them.
export default function CheckoutSuccessPage() {
  return (
    <>
      <SiteHeader />
      <main className="min-h-dvh bg-brand-cream text-brand-ink">
        <div className="mx-auto max-w-xl px-5 pb-24 pt-24">
          <Box className="px-6 py-8 md:px-10">
            <h1 className="font-serif text-4xl italic">Thank you</h1>
            <p className="mt-4">
              We&rsquo;re confirming your payment with Stripe. Your order will be
              recorded as soon as they let us know.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-block border border-current px-6 py-3 text-xs uppercase tracking-widest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
            >
              Back to the shop
            </Link>
          </Box>
        </div>
      </main>
    </>
  );
}
