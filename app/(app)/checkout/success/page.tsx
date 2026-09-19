import Link from "next/link";

export const metadata = { title: "Thank you — TWOGATHER" };

// Deliberately static. Reaching this page proves nothing about payment: it
// reads no query params and no database, and never claims the order is paid.
// Paid orders exist only because the signature-verified Stripe webhook made them.
export default function CheckoutSuccessPage() {
  return (
    <main className="min-h-screen bg-brand-cream text-brand-ink">
      <div className="mx-auto flex max-w-xl flex-col gap-6 px-5 py-24">
        <Link href="/">
          <img src="/logo.svg" alt="TWOGATHER" className="h-10 w-auto" />
        </Link>
        <h1 className="font-serif text-3xl italic">Thank you</h1>
        <p>
          We&rsquo;re confirming your payment with Stripe. Your order will be
          recorded as soon as they let us know.
        </p>
        <Link href="/" className="underline">
          Back to the shop
        </Link>
      </div>
    </main>
  );
}
