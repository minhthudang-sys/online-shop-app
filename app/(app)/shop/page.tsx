import type { Product } from "@/payload-types";
import { ProductDots } from "@/components/product-dots";
import { ProductPanel } from "@/components/product-panel";
import { SiteHeader } from "@/components/site-header";
import { getProducts } from "@/lib/products";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shop — TWOGATHER" };

export default async function ShopPage() {
  const products = (await getProducts()).filter(
    (p): p is Product & { slug: string } => Boolean(p.slug),
  );

  return (
    <>
      <SiteHeader active="shop" />
      <main data-reveal-root className="bg-brand-cream text-brand-ink">
        <h1 className="sr-only">Shop</h1>
        {products.length === 0 ? (
          <p className="mx-auto max-w-md px-5 pb-24 pt-32 text-center">
            No products are available right now — check back soon.
          </p>
        ) : (
          <>
            <ProductDots items={products.map((p) => ({ slug: p.slug, name: p.name }))} />
            {products.map((product, index) => (
              <ProductPanel key={product.id} product={product} index={index} as="h2" />
            ))}
          </>
        )}
      </main>
    </>
  );
}
