import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A number tile: a label and icon on top, the figure under it, then an optional
 * one-line note. A tile with `href` opens the list behind the number.
 */
export default function StatCard({
  label,
  value,
  sub,
  icon,
  href,
  attention = false,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon?: React.ReactNode;
  href?: string;
  /** Amber, for a number somebody has to act on. */
  attention?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-sm text-neutral-500">{label}</span>
        {icon && (
          <span
            aria-hidden
            className={cn(
              "shrink-0 rounded-lg p-2 [&_svg]:size-4",
              attention ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-600"
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className={cn("mt-3", href && "pr-5")}>
        <span className="block break-words text-xl font-semibold tabular-nums text-neutral-950 sm:text-2xl">
          {value}
        </span>
        {sub && <span className="mt-1 block text-xs text-neutral-500">{sub}</span>}
      </div>
    </>
  );

  const cls = cn(
    "relative flex h-full min-w-0 flex-col justify-between rounded-xl border bg-white p-4 shadow-sm sm:p-5",
    attention && "border-amber-200",
    href &&
      "transition hover:border-red-200 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  );

  return href ? (
    <Link href={href} className={cls}>
      {body}
      <ArrowUpRight aria-hidden className="absolute bottom-5 right-4 size-4 text-neutral-400" />
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
