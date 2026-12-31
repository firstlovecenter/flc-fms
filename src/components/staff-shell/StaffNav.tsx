"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Ref } from "react";
import { cn } from "@/lib/utils";
import type { PermissionSet } from "@/lib/permissions";
import { isNavItemActive, staffNavSections } from "@/components/staff-shell/nav";

const STYLES = {
  sidebar: {
    search: "px-4 pb-1",
    empty: "px-5 py-4",
    section: "mb-1",
    heading: "px-5 pb-1 pt-4 text-neutral-500",
    item: "px-5",
    active: "border-r-2 border-red-600 bg-red-50 text-red-700",
    idle: "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-800",
    activeIcon: "text-red-600",
    idleIcon: "text-neutral-400",
  },
  menu: {
    search: "px-3 pb-1",
    empty: "px-3 py-4",
    section: "mb-2",
    heading: "px-3 pb-1 pt-2 text-muted-foreground",
    item: "min-h-11 rounded-lg px-3",
    active: "bg-primary/15 text-foreground",
    idle: "text-muted-foreground hover:bg-accent hover:text-foreground",
    activeIcon: "",
    idleIcon: "",
  },
} as const;

/** The staff menu with its search box: the sidebar on wide screens, the drop-down on phones. */
export default function StaffNav({
  variant,
  role,
  permissions,
  search,
  onSearch,
  onNavigate,
  searchRef,
}: {
  variant: keyof typeof STYLES;
  role: string;
  permissions?: PermissionSet;
  search: string;
  onSearch: (value: string) => void;
  /** Called when a link is followed. */
  onNavigate?: () => void;
  searchRef?: Ref<HTMLInputElement>;
}) {
  const pathname = usePathname();
  const sections = staffNavSections(role, permissions, search);
  const s = STYLES[variant];
  const searchId = `staff-nav-search-${variant}`;

  return (
    <>
      <div className={s.search}>
        <label htmlFor={searchId} className="sr-only">
          Find a workspace
        </label>
        <input
          ref={searchRef}
          id={searchId}
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Find a workspace"
          autoComplete="off"
          aria-keyshortcuts="Control+K Meta+K"
          className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
        />
      </div>

      {sections.length === 0 && (
        <p role="status" className={cn("text-sm text-neutral-500", s.empty)}>
          No matching workspaces.
        </p>
      )}

      {sections.map((section) => (
        <div key={section.heading} className={s.section}>
          <p className={cn("text-[10px] font-bold uppercase tracking-widest", s.heading)}>
            {section.heading}
          </p>
          {section.items.map(({ href, label, icon: Icon }) => {
            const active = isNavItemActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 py-2 text-left text-sm font-medium transition-colors",
                  s.item,
                  active ? s.active : s.idle
                )}
              >
                <Icon aria-hidden className={cn("size-4 shrink-0", active ? s.activeIcon : s.idleIcon)} />
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </>
  );
}
