import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Briefcase,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  KeyRound,
  LayoutDashboard,
  ListTodo,
  MessageSquare,
  Package,
  Plus,
  Settings,
  ShieldAlert,
  Tags,
  UserCircle,
  Users,
  Wallet,
  Warehouse,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  STAFF_ACTION_ITEMS,
  STAFF_ADMIN_NAV,
  STAFF_BOTTOM_NAV,
  STAFF_NAV_GROUPS,
  navItemVisible,
  type Permission,
  type PermissionSet,
} from "@/lib/permissions";
import type { NavItemDef } from "@/lib/permissions/routes";

const NAV_ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/tasks": ListTodo,
  "/bookings": CalendarDays,
  "/checkin": ClipboardCheck,
  "/ceremony-codes": KeyRound,
  "/ceremony-codes/officiants": Users,
  "/bookings/content": FileText,
  "/feedback": MessageSquare,
  "/duty": ClipboardList,
  "/facilities": Building2,
  "/facilities/categories": Tags,
  "/facilities/corporate-donations": Briefcase,
  "/items": Package,
  "/storerooms": Warehouse,
  "/inventory": Boxes,
  "/maintenance": Wrench,
  "/transactions": ArrowLeftRight,
  "/transactions/accounts": Wallet,
  "/reports": BarChart3,
  "/staff": Users,
  "/users": Users,
  "/audit": ShieldAlert,
  "/settings": Settings,
  "/profile": UserCircle,
};

/** Other words people type when they look for a page. */
const NAV_KEYWORDS: Record<string, string> = {
  "/dashboard": "home overview",
  "/tasks": "todo to-do inbox task list",
  "/duty": "schedule checklist man on duty",
  "/bookings": "reservations booking list",
  "/checkin": "checkin arrival",
  "/ceremony-codes": "wedding naming ceremony access code",
  "/ceremony-codes/officiants": "clergy bishops celebrant",
  "/bookings/content": "terms faq",
  "/facilities": "venues rooms halls",
  "/facilities/categories": "pricing rates donations",
  "/facilities/corporate-donations": "company organisation business rates prices pricing cost",
  "/items": "bundles bookable items",
  "/storerooms": "storage qr collect return",
  "/inventory": "stock equipment",
  "/maintenance": "repairs",
  "/feedback": "suggestions public feedback complaint form",
  "/transactions": "income expenses savings",
  "/transactions/accounts": "payment source bank mobile money cash",
  "/reports": "analytics summary",
  "/staff": "employees team",
  "/settings": "configuration contact",
  "/profile": "account me password",
  "/users": "accounts user management",
  "/audit": "history",
  "/bookings/new": "create booking add booking",
  "/bookings/new-items": "create storeroom",
  "/duty/new": "assign schedule",
  "/transactions/new-expense": "add create expense",
  "/transactions/new-income": "add create income",
};

/** Pages inside a section that only a search turns up. */
const SEARCH_ONLY_ITEMS: NavItemDef[] = [
  { href: "/ceremony-codes/officiants", label: "Officiants", permission: "ceremony:manage" },
  { href: "/transactions/accounts", label: "Accounts", permission: "finance:manage_accounts" },
  { href: "/facilities/categories", label: "Categories & Pricing", superAdminOnly: true },
];

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  FACILITY_MANAGER: "Facility Manager",
  VICAR: "Coordinator",
  PATRON: "Patron",
  BOOKING_MANAGER: "Booking Manager",
  STAFF: "Staff",
};

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role.replace(/_/g, " ");
}

export type NavLink = { href: string; label: string; icon: LucideIcon };
export type NavSection = { heading: string; items: NavLink[] };

const SECTIONS: { heading: string; items: NavItemDef[] }[] = [
  ...STAFF_NAV_GROUPS.map((group) => ({ heading: group.label, items: group.items })),
  { heading: "Administration", items: STAFF_ADMIN_NAV },
  { heading: "Account", items: STAFF_BOTTOM_NAV },
];

const SEARCH_SECTIONS: { heading: string; items: NavItemDef[] }[] = [
  { heading: "Actions", items: STAFF_ACTION_ITEMS },
  ...SECTIONS,
  { heading: "More pages", items: SEARCH_ONLY_ITEMS },
];

/**
 * The sections of the staff menu this person may open. With a search, only what
 * matches it, plus the shortcuts and inner pages the menu leaves out.
 */
export function staffNavSections(
  role: string,
  permissions: PermissionSet | undefined,
  search = ""
): NavSection[] {
  const hasPerm = (p: Permission) => role === "SUPER_ADMIN" || (permissions?.[p] ?? false);
  const query = search.trim().toLowerCase();

  return (query ? SEARCH_SECTIONS : SECTIONS)
    .map(({ heading, items }) => ({
      heading,
      items: items
        .filter((item) => navItemVisible(item, role, hasPerm))
        .filter(
          (item) =>
            !query ||
            `${heading} ${item.label} ${NAV_KEYWORDS[item.href] ?? ""}`.toLowerCase().includes(query)
        )
        .map(({ href, label }) => ({ href, label, icon: NAV_ICONS[href] ?? Plus })),
    }))
    .filter((section) => section.items.length > 0);
}

const MENU_ITEMS = SECTIONS.flatMap(({ heading, items }) =>
  items.map(({ href }) => ({ href, heading }))
);

const covers = (href: string, pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** The menu entry a page belongs to: the most specific one that covers its path. */
function menuItemFor(pathname: string) {
  return MENU_ITEMS.filter((item) => covers(item.href, pathname)).sort(
    (a, b) => b.href.length - a.href.length
  )[0];
}

export function isNavItemActive(pathname: string, href: string): boolean {
  return menuItemFor(pathname)?.href === href;
}

/** The menu section a page sits in, or null outside the staff portal. */
export function navSectionFor(pathname: string): string | null {
  return menuItemFor(pathname)?.heading ?? null;
}
