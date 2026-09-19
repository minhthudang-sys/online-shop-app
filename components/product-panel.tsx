import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/payload-types";
import { Box } from "@/components/box";
import { BuyButton } from "@/components/buy-button";
import { formatPrice } from "@/lib/format";
import { PROCESS_LABELS, ROAST_LEVEL_LABELS } from "@/lib/product-labels";
import { cn } from "@/lib/utils";

// Three block layouts behind the product image, picked by index. Rectangles
// use fixed ink opacity steps only (no new colours).
const COMPOSITIONS = [
  ["left-0 top-0 h-3/5 w-2/3", "bottom-0 right-0 h-1/2 w-3/5", "bottom-0 left-0 h-2/5 w-1/3"],
  ["right-0 top-0 h-2/3 w-1/2", "bottom-0 left-0 h-1/2 w-3/5", "bottom-0 right-0 h-1/4 w-1/3"],
  ["left-0 top-1/4 h-1/2 w-full", "right-0 top-0 h-1/4 w-1/2", "bottom-0 left-0 h-1/4 w-2/5"],
];
const TINTS = ["bg-brand-ink/90", "bg-brand-ink/60", "bg-brand-ink/15"];

export function ProductPanel({
  product,
  index,
  as: Heading,
}: {
  product: Product;
  index: number;
  as: "h1" | "h2";
}) {
  const scheme = index % 2 === 0 ? "cream" : "ink";
  const image = typeof product.image === "object" ? product.image : null;
  const titleId = `${product.slug}-title`;

  const stats = [
    { label: "Origin", value: product.origin },
    { label: "Process", value: product.process ? PROCESS_LABELS[product.process] ?? product.process : null },
    { label: "Roast", value: product.roastLevel ? ROAST_LEVEL_LABELS[product.roastLevel] ?? product.roastLevel : null },
    { label: "Tasting notes", value: product.tastingNotes },
  ].filter((s): s is { label: string; value: string } => Boolean(s.value));

  return (
    <section
      id={product.slug ?? undefined}
      aria-labelledby={titleId}
      className="grid min-h-dvh snap-start md:grid-cols-2"
    >
      {/* Left half: tint composition + image */}
      <div
        className={cn(
          "relative min-h-[55dvh] overflow-hidden md:min-h-dvh",
          scheme === "ink" ? "bg-brand-cream" : "bg-brand-ink/10",
        )}
      >
        {COMPOSITIONS[index % COMPOSITIONS.length].map((position, i) => (
          <div key={i} aria-hidden className={cn("absolute", position, TINTS[i])} />
        ))}
        <div className="absolute inset-0 px-8 pb-8 pt-20 md:px-16 md:pb-16 md:pt-24">
          <div className="relative h-full w-full">
            {image?.url ? (
              <Image
                src={image.url}
                alt={image.alt ?? product.name}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                priority={index === 0}
                className="object-contain drop-shadow-[0_20px_30px_rgba(55,30,15,0.35)]"
              />
            ) : null}
          </div>
        </div>
      </div>

      {/* Right half: boxes + footer bar */}
      <div
        className={cn(
          "flex flex-col px-5 pt-8 md:px-10 md:pt-24",
          scheme === "ink" ? "bg-brand-ink text-brand-cream" : "bg-brand-cream text-brand-ink",
        )}
      >
        <div className="my-auto flex flex-col py-10">
          {product.process ? (
            <Box className="box-reveal ml-[45%] w-fit px-6 py-2 text-xs uppercase tracking-widest">
              {PROCESS_LABELS[product.process] ?? product.process}
            </Box>
          ) : null}
          <Box className="box-reveal -mt-px px-6 py-6 md:px-10">
            <Heading
              id={titleId}
              className="font-serif text-4xl italic leading-none md:text-6xl"
            >
              {Heading === "h2" ? (
                <Link
                  href={`/products/${product.slug}`}
                  className="hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
                >
                  {product.name}
                </Link>
              ) : (
                product.name
              )}
            </Heading>
          </Box>
          <Box className="box-reveal -mt-px px-6 py-5 md:px-10">
            <p>{product.description}</p>
          </Box>
          {stats.length > 0 ? (
            <dl className="-mt-px grid grid-cols-2 md:grid-cols-4">
              {stats.map(({ label, value }) => (
                <Box key={label} className="box-reveal -ml-px -mt-px px-4 py-3 first:ml-0">
                  <dt className="text-xs uppercase tracking-widest">{label}</dt>
                  <dd className="mt-1 font-serif italic">{value}</dd>
                </Box>
              ))}
            </dl>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-current py-5">
          <p className="font-serif text-2xl italic">{formatPrice(product.priceInCents)}</p>
          <BuyButton product={product} scheme={scheme} />
        </div>
      </div>
    </section>
  );
}
