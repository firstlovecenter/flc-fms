"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Repeat2 } from "lucide-react";
import { logout, switchToStaffContext } from "@/actions/auth.actions";
import Logo from "@/components/brand/Logo";
import PushNotificationToggle from "@/components/layout/PushNotificationToggle";
import { useStackedTables } from "@/components/ui/useStackedTables";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/patron/dashboard", label: "Home" },
  { href: "/patron/book", label: "Book" },
  { href: "/patron/bookings", label: "My bookings" },
  { href: "/patron/profile", label: "Profile" },
];

/** The patron portal's header: the visitor site's bar with the patron's own sections and account menu. */
export default function PatronNavbar({
  initials,
  name,
  profilePicture,
  canUseStaffContext = false,
}: {
  initials: string;
  name: string;
  profilePicture?: string;
  canUseStaffContext?: boolean;
}) {
  // Tables become labelled cards on phones (see "Phone tables" in globals.css).
  useStackedTables("main");
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 lg:px-8">
        <Link href="/patron/dashboard" aria-label="First Love Center, patron home">
          <Logo size={40} />
        </Link>
        <AccountMenu
          initials={initials}
          name={name}
          profilePicture={profilePicture}
          canUseStaffContext={canUseStaffContext}
        />
        <nav
          aria-label="Patron"
          className="flex w-full flex-wrap gap-1 border-t border-stone-100 pt-2 md:order-1 md:ml-auto md:w-auto md:border-0 md:pt-0"
        >
          {NAV.map(({ href, label }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                  active ? "bg-red-50 text-red-700" : "text-stone-600 hover:bg-stone-100"
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

function AccountMenu({
  initials,
  name,
  profilePicture,
  canUseStaffContext,
}: {
  initials: string;
  name: string;
  profilePicture?: string;
  canUseStaffContext: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function handleLogout() {
    await logout();
    router.push("/patron/login");
  }

  async function handleStaffPortal() {
    const result = await switchToStaffContext();
    if (result.success && result.redirectTo) router.push(result.redirectTo);
  }

  const item =
    "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-stone-700 hover:bg-stone-100";

  return (
    <div ref={rootRef} className="relative md:order-2">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="patron-account"
        className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-stone-700 hover:bg-stone-100"
      >
        {profilePicture ? (
          <Image
            src={profilePicture}
            alt=""
            width={32}
            height={32}
            unoptimized
            className="size-8 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="flex size-8 items-center justify-center rounded-full bg-red-50 text-xs font-bold text-red-700"
          >
            {initials}
          </span>
        )}
        {name.split(" ")[0]}
        <ChevronDown aria-hidden className={cn("size-4 text-stone-400 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div
          id="patron-account"
          className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg"
        >
          <p className="truncate border-b border-stone-100 px-3 pb-2 pt-1.5 text-sm font-semibold">{name}</p>
          <PushNotificationToggle className="min-h-10 w-full rounded-lg px-3 hover:bg-stone-100" />
          {canUseStaffContext && (
            <button type="button" onClick={handleStaffPortal} className={item}>
              <Repeat2 aria-hidden className="size-4 text-stone-400" /> Switch to staff portal
            </button>
          )}
          <button type="button" onClick={handleLogout} className={item}>
            <LogOut aria-hidden className="size-4 text-stone-400" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}
