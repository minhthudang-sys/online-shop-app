import { Box } from "@/components/box";
import { SiteHeader } from "@/components/site-header";
import { aboutContent as c } from "@/lib/about-content";

export const metadata = { title: "About — TWOGATHER" };

export default function AboutPage() {
  return (
    <>
      <SiteHeader active="about" />
      <main className="bg-brand-cream text-brand-ink md:grid md:grid-cols-2">
        {/* Left half: fixed on desktop, banner on mobile */}
        <div className="flex min-h-[45dvh] flex-col justify-end gap-6 bg-brand-ink px-5 pb-10 pt-24 text-brand-cream md:fixed md:inset-y-0 md:left-0 md:min-h-0 md:w-1/2 md:flex-row md:items-end md:justify-between md:px-10">
          <h1 className="font-serif text-6xl italic leading-none md:text-8xl">{c.heading}</h1>
          <p className="max-w-xs">{c.statement}</p>
        </div>

        {/* Right half: scrolls */}
        <div className="flex flex-col gap-10 px-5 py-16 md:col-start-2 md:min-h-dvh md:justify-between md:px-10 md:pb-16 md:pt-28">
          <section aria-labelledby="story">
            <h2 id="story" className="mb-6 font-serif text-4xl italic md:text-5xl">
              {c.story.title}
            </h2>
            <div className="flex flex-col gap-4">
              {c.story.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <div className="mt-8 grid md:grid-cols-3">
              {c.values.map((v) => (
                <Box key={v} className="-mt-px px-5 py-4 md:-ml-px md:first:ml-0">
                  {v}
                </Box>
              ))}
            </div>
          </section>

          <section aria-labelledby="philosophy" className="flex flex-col gap-3">
            <h2 id="philosophy" className="text-xs uppercase tracking-widest">
              {c.philosophy.title}
            </h2>
            <p>{c.philosophy.body}</p>
          </section>

          <section aria-labelledby="vision">
            <Box className="px-6 py-6">
              <h2 id="vision" className="mb-3 text-xs uppercase tracking-widest">
                {c.vision.title}
              </h2>
              <p>{c.vision.body}</p>
            </Box>
          </section>
        </div>
      </main>
    </>
  );
}
