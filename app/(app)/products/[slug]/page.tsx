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
    <main className="bg-brand-cream text-brand-ink">
      <SiteHeader active="shop" />
      <ProductPanel product={product} index={0} as="h1" />
    </main>
  );
}
