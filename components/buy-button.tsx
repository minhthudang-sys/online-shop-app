import type { Product } from "@/payload-types";
import { buyNow } from "@/app/(app)/products/[slug]/actions";
import { cn } from "@/lib/utils";

// Only `productId` is sent. The server re-reads the price from Payload.
export function BuyButton({
  product,
  scheme,
}: {
  product: Product;
  scheme: "cream" | "ink";
}) {
  return (
    <form action={buyNow}>
      <input type="hidden" name="productId" value={product.id} />
      <button
        type="submit"
        disabled={!product.inStock}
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
    </form>
  );
}
