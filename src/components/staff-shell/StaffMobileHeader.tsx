"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type RefObject } from "react";
import { LogOut, Menu, X } from "lucide-react";
import Logo from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import PushNotificationToggle from "@/components/layout/PushNotificationToggle";
import PortalSwitcher from "@/components/staff-shell/PortalSwitcher";
import StaffNav from "@/components/staff-shell/StaffNav";
import { roleLabel } from "@/components/staff-shell/nav";
import type { PermissionSet } from "@/lib/permissions";

/** Phones and tablets: a header whose menu button opens the staff menu under it. */
export default function StaffMobileHeader({
  role,
  permissions,
  canUsePatronContext = false,
  onLogout,
  open,
  onOpenChange,
  searchRef,
}: {
  role: string;
  permissions?: PermissionSet;
  canUsePatronContext?: boolean;
  onLogout: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  const pathname = usePathname();
  const [search, setSearch] = useState("");

  useEffect(() => {
    onOpenChange(false);
    setSearch("");
  }, [pathname, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  return (
    <div className="shrink-0 print:hidden lg:hidden">
      <header className="flex items-center justify-between border-b bg-card px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={open}
          aria-controls="staff-mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => onOpenChange(!open)}
        >
          {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
        </button>
        <Link href="/dashboard" aria-label="Open the dashboard">
          <Logo size={28} />
        </Link>
        <PushNotificationToggle />
        <Button variant="ghost" size="icon" onClick={onLogout} aria-label="Logout" className="size-11">
          <LogOut aria-hidden className="size-4" />
        </Button>
      </header>

      {open && (
        <nav
          id="staff-mobile-nav"
          aria-label="Staff"
          data-no-pull
          className="max-h-[75dvh] overflow-y-auto border-b bg-card px-2 py-3"
        >
          {canUsePatronContext && (
            <PortalSwitcher current="staff" staffLabel={roleLabel(role)} className="px-3 pb-3" />
          )}
          <StaffNav
            variant="menu"
            role={role}
            permissions={permissions}
            search={search}
            onSearch={setSearch}
            onNavigate={() => onOpenChange(false)}
            searchRef={searchRef}
          />
        </nav>
      )}
    </div>
  );
}
