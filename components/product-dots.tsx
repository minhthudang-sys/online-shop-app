"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Dot navigator + URL-hash sync for /shop. Native anchors do the jumping;
// this only tracks which panel is centred and mirrors it into the hash.
export function ProductDots({ items }: { items: { slug: string; name: string }[] }) {
  const [active, setActive] = useState<string | undefined>(items[0]?.slug);

  useEffect(() => {
    const sections = items
      .map((i) => document.getElementById(i.slug))
      .filter((el): el is HTMLElement => el !== null);

    // /shop#slug deep link: the browser's own load-time fragment scroll is
    // smooth (html scroll-behavior) and is sometimes skipped or aborted, which
    // leaves the page at the top. Jump there instantly if it did not land.
    const target = window.location.hash.slice(1);
    if (items.some((i) => i.slug === target)) {
      const el = document.getElementById(target);
      if (el && Math.abs(el.getBoundingClientRect().top) > 4) {
        el.scrollIntoView({ block: "start", behavior: "instant" });
      }
    }

    // Once the visitor follows a link to another page (e.g. a panel name via
    // keyboard: focusing it scrolls, then Enter), stop writing the hash. A
    // late replaceState would otherwise overwrite the pending navigation.
    let leaving = false;
    const onClick = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const link = (e.target as Element).closest("a");
      if (link && link.pathname !== window.location.pathname) leaving = true;
    };
    document.addEventListener("click", onClick, true);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setActive(entry.target.id);
          if (leaving) continue;
          // Never write the hash at the very top: it would fight a
          // /shop#slug deep link that the browser has not scrolled to yet.
          if (window.scrollY >= 8) {
            // Pass history.state, not null. Next patches replaceState: with null
            // it re-copies its router state and dispatches ACTION_RESTORE, which
            // during an in-flight Server Action swallowed Buy Now's external
            // redirect; state carrying `__NA` hits the patch's early return.
            // Relies on a Next internal (checked in 16.3.4 app-router.js).
            history.replaceState(history.state, "", `#${entry.target.id}`);
          }
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => {
      document.removeEventListener("click", onClick, true);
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
