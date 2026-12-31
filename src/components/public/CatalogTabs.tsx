import Link from "next/link";
import { cn } from "@/lib/utils";
import { CATALOG_VIEWS, type CatalogView } from "@/components/public/catalog-views";

/** Switches between what the campus offers. Each choice has its own address. */
export default function CatalogTabs({ active }: { active: CatalogView }) {
  return (
    <nav aria-label="What we offer" className="mb-7 flex flex-wrap gap-1">
      {CATALOG_VIEWS.map(({ id, href, label }) => (
        <Link
          key={id}
          href={href}
          scroll={false}
          aria-current={active === id ? "page" : undefined}
          className={cn(
            "rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
            active === id ? "bg-red-50 text-red-700" : "text-stone-600 hover:bg-stone-100"
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
