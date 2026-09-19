"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Dot navigator for /shop. Native anchors do the jumping (and set the URL
// hash); this only tracks which panel is centred for the active dot.
export function ProductDots({ items }: { items: { slug: string; name: string }[] }) {
  const [active, setActive] = useState<string | undefined>(items[0]?.slug);

  useEffect(() => {
    const sections = items
      .map((i) => document.getElementById(i.slug))
      .filter((el): el is HTMLElement => el !== null);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav
      aria-label="Products"
      className="fixed left-3 top-1/2 z-40 hidden -translate-y-1/2 flex-col border border-brand-ink bg-brand-cream p-1 md:flex"
    >
      {items.map(({ slug, name }) => (
        <a
          key={slug}
          href={`#${slug}`}
          aria-label={name}
          aria-current={active === slug ? "true" : undefined}
          className="flex h-6 w-6 items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
        >
          <span
            aria-hidden
            className={cn(
              "block h-3 w-3 border border-brand-ink",
              active === slug ? "bg-brand-ink" : "bg-brand-cream",
            )}
          />
        </a>
      ))}
    </nav>
  );
}
