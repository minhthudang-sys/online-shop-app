import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductPanel } from "@/components/product-panel";
import { SiteHeader } from "@/components/site-header";
import { getProductBySlug } from "@/lib/products";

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

  return (
    <>
      <SiteHeader />
      <main className="relative bg-brand-cream text-brand-ink">
        <Link
          href="/shop"
          className="absolute left-4 top-[4.25rem] z-10 border border-brand-ink bg-brand-cream px-3 py-1.5 text-xs uppercase tracking-widest text-brand-ink hover:bg-brand-ink hover:text-brand-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink md:left-10"
        >
          Back to shop
        </Link>
        <ProductPanel product={product} index={0} as="h1" />
      </main>
    </>
  );
}
