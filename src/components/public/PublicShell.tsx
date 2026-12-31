import Link from "next/link";
import type { ReactNode } from "react";
import PublicSiteNav from "@/components/public/PublicSiteNav";
import type { PublicNavPage } from "@/components/public/public-nav";
import { cn } from "@/lib/utils";

const WIDTH = { sm: "max-w-3xl", md: "max-w-5xl", lg: "max-w-6xl" } as const;

/** Every visitor page: the header, an optional full-width hero, the page, the footer. */
export default function PublicShell({
  current,
  children,
  hero,
  maxWidth = "lg",
  officePhone,
  officeEmail,
}: {
  current?: PublicNavPage;
  children: ReactNode;
  /** Runs edge to edge between the header and the page. */
  hero?: ReactNode;
  maxWidth?: keyof typeof WIDTH;
  officePhone?: string;
  officeEmail?: string;
}) {
  const linkClass = "underline hover:text-stone-700";

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-stone-900">
      <PublicSiteNav current={current} />
      <main className="flex-1">
        {hero}
        <div className={cn("mx-auto w-full px-5 py-8 sm:py-12", WIDTH[maxWidth])}>{children}</div>
      </main>
      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-5 py-6 text-center text-xs text-stone-500">
          <span>First Love Center</span>
          {officePhone && (
            <a href={`tel:${officePhone}`} className={linkClass}>
              {officePhone}
            </a>
          )}
          {officeEmail && (
            <a href={`mailto:${officeEmail}`} className={cn(linkClass, "break-all")}>
              {officeEmail}
            </a>
          )}
          <Link href="/feedback" className={linkClass}>
            Share feedback
          </Link>
          <Link href="/login" className={linkClass}>
            Staff access
          </Link>
        </div>
      </footer>
    </div>
  );
}
