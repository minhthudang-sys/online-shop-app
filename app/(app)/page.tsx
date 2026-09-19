import Link from "next/link";
import { Box } from "@/components/box";
import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="min-h-dvh bg-brand-cream text-brand-ink">
        <div className="mx-auto flex min-h-dvh max-w-[100rem] flex-col justify-center px-4 pb-10 pt-24 md:px-10">
          <div className="relative mx-auto w-full max-w-6xl">
            <Box className="absolute bottom-full right-[8%] border-b-0 bg-brand-cream px-6 py-3 text-xs uppercase tracking-widest">
              Specialty Coffee
            </Box>
            <Box className="px-6 py-8 md:px-16 md:py-12">
              <h1 className="text-center font-serif text-[clamp(2.5rem,8vw,7rem)] italic leading-[0.95] tracking-tight">
                Good coffee brings us together.
              </h1>
            </Box>
            <div className="mt-[-1px] flex flex-col md:flex-row md:items-start">
              <Box className="px-5 py-4 md:ml-[15%] md:w-72">
                <p>
                  Each single-serve drip bag hangs straight over your cup and
                  filters slowly.
                </p>
              </Box>
              <Box className="px-5 py-4 md:-ml-px md:mt-6 md:w-72">
                <p>
                  A full pour-over without the equipment — specialty coffee,
                  brewed anywhere.
                </p>
              </Box>
              <Link
                href="/shop"
                className="mt-6 self-start border border-brand-ink bg-brand-ink px-6 py-3 text-xs uppercase tracking-widest text-brand-cream hover:bg-brand-cream hover:text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink md:ml-8 md:mt-10"
              >
                Shop drip bags
              </Link>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
