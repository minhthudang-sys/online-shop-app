import { getProducts } from "@/lib/products";
import { ProductGrid } from "@/components/product-grid";

export const dynamic = "force-dynamic";

export default async function Home() {
  const products = await getProducts();

  return (
    <main className="min-h-screen bg-brand-cream text-brand-ink">
      <div className="mx-auto flex max-w-5xl flex-col gap-16 px-5 py-16">
        <header className="flex flex-col items-center gap-6 text-center">
          <h1>
            <img src="/logo.svg" alt="TWOGATHER" className="h-24 w-auto" />
          </h1>
          <p className="max-w-md font-serif text-xl italic">
            Good coffee brings us together.
          </p>
        </header>

        <section aria-label="Products">
          <ProductGrid products={products} />
        </section>

        <section className="max-w-2xl self-center text-center">
          <h2 className="mb-2 text-sm uppercase tracking-widest">
            What is a drip bag?
          </h2>
          <p>
            Each single-serve drip bag hangs straight over your cup, filters
            slowly, and gives you a full pour-over without the equipment —
            specialty coffee, brewed anywhere.
          </p>
        </section>

        <footer className="flex justify-center border-t border-brand-ink/10 pt-8 text-xs uppercase tracking-widest">
          TWOGATHER
        </footer>
      </div>
    </main>
  );
}
