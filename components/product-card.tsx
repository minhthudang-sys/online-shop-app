import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/payload-types";

function formatPrice(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function ProductCard({ product }: { product: Product }) {
  const image = typeof product.image === "object" ? product.image : null;

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex flex-col gap-4"
    >
      <div className="relative aspect-square overflow-hidden bg-brand-cream">
        {image?.url ? (
          <Image
            src={image.url}
            alt={image.alt ?? product.name}
            fill
            className="object-contain transition-transform group-hover:scale-105"
          />
        ) : null}
        {!product.inStock ? (
          <span className="absolute right-3 top-3 bg-brand-ink px-2 py-1 text-xs uppercase tracking-widest text-brand-cream">
            Sold out
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1 text-brand-ink">
        <h3 className="font-serif text-lg italic">{product.name}</h3>
        <p>{formatPrice(product.priceInCents)}</p>
      </div>
    </Link>
  );
}
