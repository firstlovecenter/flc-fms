"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { logout } from "@/actions/auth.actions";
import StaffMobileHeader from "@/components/staff-shell/StaffMobileHeader";
import StaffSidebar from "@/components/staff-shell/StaffSidebar";
import OfflineQueueBanner from "@/components/layout/OfflineQueueBanner";
import ImpersonationBanner from "@/components/ImpersonationBanner";
import BodyScope from "@/components/layout/BodyScope";
import { useStackedTables } from "@/components/ui/useStackedTables";
import type { PermissionSet } from "@/lib/permissions";

interface ImpersonatedBy {
  id: string;
  name: string;
}

export default function StaffShell({
  children,
  name,
  role,
  canUsePatronContext,
  permissions,
  impersonatedBy,
}: {
  children: React.ReactNode;
  name: string;
  role: string;
  canUsePatronContext?: boolean;
  permissions?: PermissionSet;
  impersonatedBy?: ImpersonatedBy;
}) {
  // Tables become labelled cards on phones (see "Phone tables" in globals.css).
  useStackedTables(".staff-main");

  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarSearch = useRef<HTMLInputElement>(null);
  const menuSearch = useRef<HTMLInputElement>(null);

  const handleLogout = useCallback(async () => {
    await logout();
    router.push("/login");
  }, [router]);

  // Ctrl K (⌘K on a Mac) goes to the menu's search box.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (window.matchMedia("(min-width: 1024px)").matches) {
        sidebarSearch.current?.focus();
        return;
      }
      flushSync(() => setMenuOpen(true));
      menuSearch.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const menu = { role, permissions, canUsePatronContext, onLogout: handleLogout };

  return (
    <div className="surface-cool flex h-[100dvh] overflow-hidden bg-secondary print:h-auto print:overflow-visible">
      <BodyScope className="surface-cool" />
      <StaffSidebar {...menu} searchRef={sidebarSearch} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden print:overflow-visible">
        {impersonatedBy && (
          <ImpersonationBanner adminName={impersonatedBy.name} targetName={name} targetRole={role} />
        )}
        <OfflineQueueBanner />
        <StaffMobileHeader
          {...menu}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          searchRef={menuSearch}
        />
        <main className="staff-main flex-1 overflow-y-auto print:overflow-visible">
          <div className="page-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
