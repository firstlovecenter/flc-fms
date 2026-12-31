export const CATALOG_VIEWS = [
  { id: "venues", href: "/catalog", label: "Venues" },
  { id: "wedding", href: "/catalog?vtype=wedding", label: "Weddings" },
  { id: "naming", href: "/catalog?vtype=naming", label: "Baby Naming Ceremonies" },
  { id: "items", href: "/catalog?tab=items", label: "Items" },
  { id: "packages", href: "/catalog?tab=packages", label: "Packages" },
] as const;

export type CatalogView = (typeof CATALOG_VIEWS)[number]["id"];

/** Reads the catalogue's address. Anything it does not know shows the venues. */
export function catalogViewFrom({ tab, vtype }: { tab?: string; vtype?: string }): CatalogView {
  if (tab === "items" || tab === "packages") return tab;
  if (vtype === "wedding" || vtype === "naming") return vtype;
  return "venues";
}
