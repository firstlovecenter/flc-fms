"use client";

import { usePathname } from "next/navigation";
import { navSectionFor } from "@/components/staff-shell/nav";

/** The menu section the current page sits in. Shows nothing outside the staff portal. */
export default function SectionEyebrow({ className }: { className?: string }) {
  const section = navSectionFor(usePathname());
  return section ? <p className={className}>{section}</p> : null;
}
