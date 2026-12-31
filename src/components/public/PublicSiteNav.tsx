import Link from "next/link";
import Logo from "@/components/brand/Logo";
import { cn } from "@/lib/utils";
import { PUBLIC_NAV, type PublicNavPage } from "@/components/public/public-nav";

/** The visitor header: every link is always in view, on phones as a second row. */
export default function PublicSiteNav({ current }: { current?: PublicNavPage }) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3">
        <Link
          href="/"
          aria-label="First Love Center home"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          <Logo size={40} />
        </Link>
        <Link
          href="/login"
          className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 sm:order-last"
        >
          Sign in
        </Link>
        <nav
          aria-label="Campus services"
          className="flex w-full flex-wrap gap-1 border-t border-stone-100 pt-2 sm:ml-auto sm:w-auto sm:border-0 sm:pt-0"
        >
          {PUBLIC_NAV.map(({ id, href, label }) => (
            <Link
              key={id}
              href={href}
              aria-current={current === id ? "page" : undefined}
              className={cn(
                "rounded-lg px-2.5 py-2 text-sm font-semibold transition-colors sm:px-3",
                current === id ? "bg-red-50 text-red-700" : "text-stone-600 hover:bg-stone-100"
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
