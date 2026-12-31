import type { ReactNode } from "react";

/** Shared pieces of the visitor listings, so venues, ceremonies and items read alike. */
export const listingGrid = "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3";
export const listingCard = "flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-sm";

export function ListingImage({
  src,
  icon: Icon,
  children,
}: {
  src?: string;
  /** Stands in when there is no photo. */
  icon: React.ElementType;
  children?: ReactNode;
}) {
  return (
    <div className="relative mb-5 h-40 w-full overflow-hidden rounded-xl">
      {src ? (
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200"
          aria-hidden
        >
          <Icon className="h-12 w-12 text-stone-400" />
        </div>
      )}
      {children}
    </div>
  );
}

export function ListingEmpty({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-white p-10 text-center">
      <p className="font-semibold text-stone-800">{title}</p>
      {children && <p className="mt-1 text-sm text-stone-500">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
