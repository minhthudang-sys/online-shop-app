import Link from "next/link";
import { cn } from "@/lib/utils";

type Active = "shop" | "about";

const LINKS: { key: Active; href: string; label: string }[] = [
  { key: "shop", href: "/shop", label: "Shop" },
  { key: "about", href: "/about", label: "About" },
];

function NavLinks({ active }: { active?: Active }) {
  return (
    <>
      {LINKS.map(({ key, href, label }) => (
        <Link
          key={key}
          href={href}
          aria-current={active === key ? "page" : undefined}
          className={cn(
            "border border-brand-ink px-4 py-2 text-xs uppercase tracking-widest",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink",
            active === key
              ? "bg-brand-ink text-brand-cream"
              : "hover:bg-brand-ink/10",
          )}
        >
          {label}
        </Link>
      ))}
    </>
  );
}

export function SiteHeader({ active }: { active?: Active }) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-brand-ink bg-brand-cream text-brand-ink">
      <div className="mx-auto grid h-14 max-w-[100rem] grid-cols-[1fr_auto_1fr] items-center px-4 md:px-10">
        <nav aria-label="Main" className="hidden gap-2 md:flex">
          <NavLinks active={active} />
        </nav>
        <details className="relative md:hidden">
          <summary className="inline-block cursor-pointer list-none border border-brand-ink px-4 py-2 text-xs uppercase tracking-widest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink [&::-webkit-details-marker]:hidden">
            Menu
          </summary>
          <nav
            aria-label="Main"
            className="absolute left-0 top-full mt-2 flex w-40 flex-col gap-2 border border-brand-ink bg-brand-cream p-2"
          >
            <NavLinks active={active} />
          </nav>
        </details>
        <Link href="/" className="justify-self-center">
          <img src="/logo.svg" alt="TWOGATHER" className="h-7 w-auto md:h-8" />
        </Link>
        <div aria-hidden />
      </div>
    </header>
  );
}
