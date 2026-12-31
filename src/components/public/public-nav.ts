/** The visitor site's menu, in order. Ceremonies and packages sit inside Venues and Items. */
export const PUBLIC_NAV = [
  { id: "home", href: "/", label: "Home" },
  { id: "venues", href: "/catalog", label: "Venues" },
  { id: "items", href: "/catalog?tab=items", label: "Items" },
  { id: "checkin", href: "/guest/checkin", label: "Check in" },
  { id: "help", href: "/faq", label: "Help" },
] as const;

export type PublicNavPage = (typeof PUBLIC_NAV)[number]["id"];
