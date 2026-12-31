"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { LogOut } from "lucide-react";
import Logo from "@/components/brand/Logo";
import PushNotificationToggle from "@/components/layout/PushNotificationToggle";
import PortalSwitcher from "@/components/staff-shell/PortalSwitcher";
import StaffNav from "@/components/staff-shell/StaffNav";
import { roleLabel } from "@/components/staff-shell/nav";
import type { PermissionSet } from "@/lib/permissions";

/** Where the menu was scrolled to; each page mounts its own shell. */
let savedScroll = 0;

/** Wide screens: the fixed staff menu. */
export default function StaffSidebar({
  role,
  permissions,
  canUsePatronContext = false,
  onLogout,
  searchRef,
}: {
  role: string;
  permissions?: PermissionSet;
  canUsePatronContext?: boolean;
  onLogout: () => void;
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  const [search, setSearch] = useState("");
  const navRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (navRef.current) navRef.current.scrollTop = savedScroll;
  }, []);

  return (
    <aside className="hidden h-full w-64 shrink-0 flex-col border-r bg-white print:hidden lg:flex">
      <div className="border-b px-6 py-5">
        <Link href="/dashboard" aria-label="Open the dashboard" className="inline-block">
          <Logo size={28} />
          <span className="mt-1 block text-sm font-bold text-red-600">{roleLabel(role)}</span>
        </Link>
        {canUsePatronContext && (
          <PortalSwitcher current="staff" staffLabel={roleLabel(role)} className="mt-3" />
        )}
        <PushNotificationToggle className="mt-3" />
      </div>

      <nav
        ref={navRef}
        aria-label="Staff"
        onScroll={(event) => {
          savedScroll = event.currentTarget.scrollTop;
        }}
        className="flex-1 overflow-y-auto py-3 [overflow-anchor:none]"
      >
        <StaffNav
          variant="sidebar"
          role={role}
          permissions={permissions}
          search={search}
          onSearch={setSearch}
          onNavigate={() => setSearch("")}
          searchRef={searchRef}
        />
      </nav>

      <div className="border-t p-4">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium text-neutral-500 hover:bg-neutral-50 hover:text-neutral-800"
        >
          <LogOut aria-hidden className="size-4" />
          Logout
        </button>
      </div>
    </aside>
  );
}
