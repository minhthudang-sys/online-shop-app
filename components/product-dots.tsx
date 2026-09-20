"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Dot navigator for /shop. Native anchors do the jumping; this tracks which
// panel is centred for the active dot and mirrors it into the URL hash.
export function ProductDots({ items }: { items: { slug: string; name: string }[] }) {
  const [active, setActive] = useState<string | undefined>(items[0]?.slug);

  useEffect(() => {
    const sections = items
      .map((i) => document.getElementById(i.slug))
      .filter((el): el is HTMLElement => el !== null);

    // Stop writing the hash once the visitor is leaving. A late replaceState
    // would overwrite a pending link navigation (focusing a panel name scrolls,
    // then Enter), and Next patches replaceState in a way that swallowed Buy
    // Now's Server Action redirect to Stripe.
    let leaving = false;
    const onClick = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const link = (e.target as Element).closest("a");
      if (link && link.pathname !== window.location.pathname) leaving = true;
    };
    const onSubmit = () => {
      leaving = true;
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setActive(entry.target.id);
          // Not at the very top: that would fight a /shop#slug deep link the
          // browser has not scrolled to yet.
          if (!leaving && window.scrollY >= 8) {
            history.replaceState(history.state, "", `#${entry.target.id}`);
          }
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      observer.disconnect();
    };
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
