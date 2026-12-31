import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import SectionEyebrow from "@/components/layout/SectionEyebrow";

/**
 * The white band a page starts with: its section, the title, one plain sentence
 * on what the page is for, and the page's actions. The band runs the full width
 * of the workspace whatever the page's own width is (see `.page-band`).
 *
 * The section name comes from the menu; a page inside a list shows a link back
 * to it instead.
 */
export default function PageHeader({
  eyebrow,
  title,
  badges,
  description,
  actions,
  back,
  meta,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  /** Status pills beside the title. */
  badges?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
  /** A quieter line under the description, such as a reference number. */
  meta?: React.ReactNode;
  className?: string;
}) {
  const eyebrowClass = "text-xs font-semibold uppercase tracking-wide text-red-600";

  return (
    <header
      data-page-header
      className={cn("page-band flex flex-wrap items-center justify-between gap-4 py-6", className)}
    >
      <div className="min-w-0">
        {back ? (
          <Link
            href={back.href}
            className="-ml-1 inline-flex min-h-6 items-center gap-1 text-sm font-medium text-neutral-600 hover:text-neutral-950"
          >
            <ChevronLeft aria-hidden className="size-4" />
            {back.label}
          </Link>
        ) : eyebrow ? (
          <p className={eyebrowClass}>{eyebrow}</p>
        ) : (
          <SectionEyebrow className={eyebrowClass} />
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="min-w-0 break-words text-3xl font-bold text-neutral-950">{title}</h1>
          {badges}
        </div>
        {description && (
          <div className="mt-2 max-w-3xl break-words text-sm text-neutral-600">{description}</div>
        )}
        {meta && <div className="mt-1 text-xs text-neutral-500">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
