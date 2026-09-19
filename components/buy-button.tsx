import type { Product } from "@/payload-types";
import { cn } from "@/lib/utils";

// PLACEHOLDER until Stripe Checkout (Phase 3) is merged. Stage 2 of the
// redesign replaces this body with Phase 3's `<form action={buyNow}>`.
export function BuyButton({
  product,
  scheme,
}: {
  product: Product;
  scheme: "cream" | "ink";
}) {
  return (
    <button
      type="button"
      disabled
      className={cn(
        "border border-current px-6 py-3 text-xs uppercase tracking-widest disabled:cursor-not-allowed",
        product.inStock
          ? scheme === "ink"
            ? "bg-brand-cream text-brand-ink"
            : "bg-brand-ink text-brand-cream"
          : "bg-transparent",
      )}
    >
      {product.inStock ? "Buy Now" : "Sold out"}
    </button>
  );
}
