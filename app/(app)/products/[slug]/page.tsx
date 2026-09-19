import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getProductBySlug } from "@/lib/products";
import { formatPrice } from "@/lib/format";
import { buyNow } from "./actions";

const PROCESS_LABELS: Record<string, string> = {
  washed: "Washed",
  natural: "Natural",
  honey: "Honey",
  other: "Other",
};

const ROAST_LEVEL_LABELS: Record<string, string> = {
  light: "Light",
  medium: "Medium",
  dark: "Dark",
};

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const image = typeof product.image === "object" ? product.image : null;

  return (
    <main className="min-h-screen bg-brand-cream text-brand-ink">
      <div className="mx-auto grid max-w-4xl gap-12 px-5 py-16 sm:grid-cols-2">
        <Link href="/" className="col-span-full">
          <img src="/logo.svg" alt="TWOGATHER" className="h-10 w-auto" />
        </Link>

        <div className="relative aspect-square bg-white">
          {image?.url ? (
            <Image
              src={image.url}
              alt={image.alt ?? product.name}
              fill
              className="object-contain"
            />
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          <h1 className="font-serif text-3xl italic">{product.name}</h1>
          <p className="text-xl">{formatPrice(product.priceInCents)}</p>

          <dl className="flex flex-col gap-2 text-sm uppercase tracking-widest">
            {product.origin ? (
              <div>
                <dt className="inline text-brand-ink/60">Origin: </dt>
                <dd className="inline normal-case tracking-normal">
                  {product.origin}
                </dd>
              </div>
            ) : null}
            {product.tastingNotes ? (
              <div>
                <dt className="inline text-brand-ink/60">Tasting notes: </dt>
                <dd className="inline normal-case tracking-normal">
                  {product.tastingNotes}
                </dd>
              </div>
            ) : null}
            {product.process ? (
              <div>
                <dt className="inline text-brand-ink/60">Process: </dt>
                <dd className="inline normal-case tracking-normal">
                  {PROCESS_LABELS[product.process] ?? product.process}
                </dd>
              </div>
            ) : null}
            {product.roastLevel ? (
              <div>
                <dt className="inline text-brand-ink/60">Roast: </dt>
                <dd className="inline normal-case tracking-normal">
                  {ROAST_LEVEL_LABELS[product.roastLevel] ??
                    product.roastLevel}
                </dd>
              </div>
            ) : null}
          </dl>

          <p className="normal-case tracking-normal">{product.description}</p>

          <form action={buyNow} className="mt-4">
            <input type="hidden" name="productId" value={product.id} />
            <button
              type="submit"
              disabled={!product.inStock}
              className="border border-brand-ink px-6 py-3 uppercase tracking-widest disabled:opacity-40"
            >
              {product.inStock ? "Buy Now" : "Sold Out"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
