import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The header a page starts with: an optional back link, the title, one plain
 * sentence on what the page is for, and the page's actions.
 *
 * `hero` sets it on a white panel; `default` sits directly on the page.
 */
export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
  meta,
  variant = "default",
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
  /** A line under the description — e.g. "Updated 10:42". */
  meta?: React.ReactNode;
  variant?: "default" | "hero";
  className?: string;
}) {
  return (
    <header
      data-page-header={variant}
      className={cn(
        variant === "hero"
          ? "rounded-xl border bg-white px-5 py-6 shadow-sm lg:px-8"
          : "mb-6",
        className
      )}
    >
      {back && (
        <Link
          href={back.href}
          className="mb-3 inline-flex h-8 items-center gap-1 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-950"
        >
          <ChevronLeft className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-red-600">
              {eyebrow}
            </p>
          )}
          <h1 className="text-balance text-2xl font-bold text-neutral-950 sm:text-3xl">{title}</h1>
          {description && (
            <div className="mt-2 min-w-0 max-w-3xl break-words text-sm text-neutral-600">
              {description}
            </div>
          )}
          {meta && <div className="mt-1.5 text-xs text-neutral-500">{meta}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
