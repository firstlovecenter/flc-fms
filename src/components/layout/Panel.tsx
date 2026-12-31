import { cn } from "@/lib/utils";

/** A white section with a title row, for a table or list that fills it edge to edge. */
export default function Panel({
  title,
  actions,
  children,
  className,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={title} className={cn("overflow-hidden rounded-xl border bg-white shadow-sm", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <h2 className="font-semibold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
