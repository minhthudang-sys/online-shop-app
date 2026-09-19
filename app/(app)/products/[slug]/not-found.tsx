import { Box } from "@/components/box";
import { SiteHeader } from "@/components/site-header";

export default function ProductNotFound() {
  return (
    <>
      <SiteHeader />
      <main className="min-h-dvh bg-brand-cream text-brand-ink">
        <div className="mx-auto max-w-xl px-5 pb-24 pt-24">
          <Box className="px-6 py-8 text-center md:px-10">
            <h1 className="font-serif text-3xl italic">
              We couldn&apos;t find that coffee.
            </h1>
            <p className="mt-4">
              The product you&apos;re looking for may have sold out or moved.
            </p>
          </Box>
        </div>
      </main>
    </>
  );
}
