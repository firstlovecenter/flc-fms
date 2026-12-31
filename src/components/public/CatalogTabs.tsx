"use client";

import Link from "next/link";
import { Building2, Package, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "venues" | "items" | "packages";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "venues",   label: "Venues",   icon: Building2 },
  { id: "items",    label: "Items",    icon: Package },
  { id: "packages", label: "Packages", icon: Layers },
];

export default function CatalogTabs({
  active,
  counts,
}: {
  active: Tab;
  counts: { venues: number; items: number; packages: number };
}) {
  return (
    <div className="flex gap-1 mb-8 p-1 rounded-xl overflow-x-auto bg-[rgba(34,34,34,0.04)] border border-[var(--border)] scrollbar-thin">
      {TABS.map(({ id, label, icon: Icon }) => {
        const isActive = active === id;
        return (
          <Link
            key={id}
            href={id === "venues" ? "/" : `/?tab=${id}`}
            className={cn(
              "min-w-[96px] sm:min-w-0 flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200",
              isActive
                ? "bg-brand text-brand-foreground shadow-[0_2px_8px_color-mix(in_oklab,var(--brand)_22%,transparent)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[rgba(34,34,34,0.04)] "
            )}
          >
            <Icon size={15} className="shrink-0" />
            {label}
            <span
              className={cn(
                "ml-1 text-xs px-1.5 py-0.5 rounded-full font-bold tabular-nums",
                isActive
                  ? "bg-white/18 text-white"
                  : "bg-[rgba(34,34,34,0.07)] text-[var(--muted-foreground)]"
              )}
            >
              {counts[id]}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
