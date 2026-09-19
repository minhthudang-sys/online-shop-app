import Link from "next/link";

export default function ProductNotFound() {
  return (
    <main className="min-h-screen bg-brand-cream text-brand-ink">
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-24 text-center">
        <Link href="/">
          <img src="/logo.svg" alt="TWOGATHER" className="h-10 w-auto" />
        </Link>
        <h1 className="font-serif text-2xl italic">
          We couldn&apos;t find that coffee.
        </h1>
        <p>
          The product you&apos;re looking for may have sold out or moved.
        </p>
      </div>
    </main>
  );
}
