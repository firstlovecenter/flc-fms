"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Layers, Minus, Package, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { ListingImage, listingCard, listingGrid } from "@/components/public/listing";
import { cn, formatCurrency } from "@/lib/utils";

type BookableItem = {
  id: string;
  name: string;
  description: string | null;
  unit: string;
  pricePerUnit: string;
  quantity: number;
  images: string[];
};

type BookableBundle = {
  id: string;
  name: string;
  description: string | null;
  tagline: string | null;
  price: string;
  images: string[];
  components: { id: string; quantity: number; label: string | null; item: BookableItem }[];
};

type Line = {
  type: "item" | "bundle";
  id: string;
  name: string;
  unitPrice: number;
  unit: string;
  qty: number;
};

export default function ItemsCatalogClient({
  items,
  bundles,
  mode,
}: {
  items: BookableItem[];
  bundles: BookableBundle[];
  mode: "items" | "packages";
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [open, setOpen] = useState(false);

  function add(line: Omit<Line, "qty">) {
    setLines((current) =>
      current.some((l) => l.id === line.id && l.type === line.type)
        ? current.map((l) => (l.id === line.id && l.type === line.type ? { ...l, qty: l.qty + 1 } : l))
        : [...current, { ...line, qty: 1 }]
    );
    setOpen(true);
  }

  function changeQty({ id, type }: Line, delta: number) {
    setLines((current) =>
      current
        .map((l) => (l.id === id && l.type === type ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0)
    );
  }

  return (
    // Room at the end so the selection never covers the last card's button.
    <div className={cn(lines.length > 0 && "pb-24")}>
      <div className={listingGrid}>
        {mode === "items"
          ? items.map((item) => (
              <article key={item.id} className={listingCard}>
                <ListingImage src={item.images[0]} icon={Package} />
                <h3 className="text-lg font-bold text-stone-900">{item.name}</h3>
                <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-stone-500">
                  {item.description}
                </p>
                <div className="mt-4 flex items-center justify-between gap-3 border-t pt-4 text-sm">
                  <span className="text-stone-500">
                    <span className="font-bold text-stone-900">{formatCurrency(Number(item.pricePerUnit))}</span>{" "}
                    donation per {item.unit}
                  </span>
                  <span className="text-stone-500">{item.quantity.toLocaleString()} in stock</span>
                </div>
                <Button
                  type="button"
                  className="mt-5 w-full"
                  onClick={() =>
                    add({
                      type: "item",
                      id: item.id,
                      name: item.name,
                      unitPrice: Number(item.pricePerUnit),
                      unit: item.unit,
                    })
                  }
                >
                  <Plus aria-hidden /> Add <span className="sr-only">{item.name}</span>
                </Button>
              </article>
            ))
          : bundles.map((bundle) => (
              <article key={bundle.id} className={listingCard}>
                <ListingImage src={bundle.images[0]} icon={Layers} />
                <h3 className="text-lg font-bold text-stone-900">{bundle.name}</h3>
                <div className="flex-1">
                  <p className="mt-2 text-sm leading-relaxed text-stone-500">
                    {bundle.description || bundle.tagline}
                  </p>
                  <details className="group mt-3 text-sm">
                    <summary className="inline-flex min-h-6 cursor-pointer list-none items-center gap-1 font-medium text-red-700 hover:underline [&::-webkit-details-marker]:hidden">
                      What is included ({bundle.components.length})
                      <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <ul className="mt-2 space-y-1.5 text-stone-600">
                      {bundle.components.map(({ id, quantity, label, item }) => (
                        <li key={id} className="flex justify-between gap-3">
                          <span>{label ?? item.name}</span>
                          <span className="shrink-0 text-stone-500">× {quantity}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
                <div className="mt-4 border-t pt-4 text-sm text-stone-500">
                  <span className="font-bold text-stone-900">{formatCurrency(Number(bundle.price))}</span> donation for
                  the package
                </div>
                <Button
                  type="button"
                  className="mt-5 w-full"
                  onClick={() =>
                    add({
                      type: "bundle",
                      id: bundle.id,
                      name: bundle.name,
                      unitPrice: Number(bundle.price),
                      unit: "package",
                    })
                  }
                >
                  <Plus aria-hidden /> Add <span className="sr-only">{bundle.name}</span>
                </Button>
              </article>
            ))}
      </div>
      {lines.length > 0 && (
        <Selection lines={lines} open={open} onToggle={() => setOpen((value) => !value)} onChangeQty={changeQty} />
      )}
    </div>
  );
}

const stepClass =
  "flex size-7 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100";

/** The running selection, kept in reach at the bottom of the screen. */
function Selection({
  lines,
  open,
  onToggle,
  onChangeQty,
}: {
  lines: Line[];
  open: boolean;
  onToggle: () => void;
  onChangeQty: (line: Line, delta: number) => void;
}) {
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const total = lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
  const query = lines.map((line) => `${line.type}=${line.id}:${line.qty}`).join(",");

  return (
    <section
      aria-label="Your selection"
      className="fixed inset-x-4 bottom-4 z-40 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl sm:left-auto sm:right-6 sm:w-96"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-stone-50"
      >
        <span className="font-bold text-stone-900">Your selection ({count})</span>
        <span className="flex items-center gap-2 text-sm font-semibold text-stone-700">
          {formatCurrency(total)}
          {open ? <ChevronDown className="size-4" aria-hidden /> : <ChevronUp className="size-4" aria-hidden />}
        </span>
      </button>
      {open && (
        <div className="border-t border-stone-200">
          <ul className="max-h-60 divide-y divide-stone-100 overflow-y-auto px-5">
            {lines.map((line) => (
              <li key={`${line.type}-${line.id}`} className="flex items-center gap-3 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-stone-900">{line.name}</p>
                  <p className="text-stone-500">
                    {formatCurrency(line.unitPrice)} per {line.unit}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className={stepClass}
                    onClick={() => onChangeQty(line, -1)}
                    aria-label={`One fewer ${line.name}`}
                  >
                    <Minus className="size-3.5" aria-hidden />
                  </button>
                  <span className="w-7 text-center font-semibold tabular-nums">{line.qty}</span>
                  <button
                    type="button"
                    className={stepClass}
                    onClick={() => onChangeQty(line, 1)}
                    aria-label={`One more ${line.name}`}
                  >
                    <Plus className="size-3.5" aria-hidden />
                  </button>
                </div>
                <button
                  type="button"
                  className="flex size-7 items-center justify-center rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-700"
                  onClick={() => onChangeQty(line, -line.qty)}
                  aria-label={`Remove ${line.name}`}
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <div className="border-t border-stone-200 p-5">
            <Link
              href={`/guest/book?type=items&lines=${encodeURIComponent(query)}`}
              className={cn(buttonVariants({ variant: "brand" }), "w-full")}
            >
              Continue to booking <ArrowRight aria-hidden />
            </Link>
            <p className="mt-3 text-center text-xs text-stone-500">Our team confirms the final donation.</p>
          </div>
        </div>
      )}
    </section>
  );
}
