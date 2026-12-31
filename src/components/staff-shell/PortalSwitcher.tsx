"use client";

import { useId, useTransition } from "react";
import { useRouter } from "next/navigation";
import { switchToPatronContext, switchToStaffContext } from "@/actions/auth.actions";
import { cn } from "@/lib/utils";

type Portal = "staff" | "patron";

/** For people who are both staff and a patron: which of the two they are acting as. */
export default function PortalSwitcher({
  current,
  staffLabel = "Staff",
  className,
}: {
  current: Portal;
  staffLabel?: string;
  className?: string;
}) {
  const id = useId();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(portal: string) {
    if (portal === current) return;
    startTransition(async () => {
      const result = await (portal === "patron" ? switchToPatronContext() : switchToStaffContext());
      if (result.success && result.redirectTo) router.push(result.redirectTo);
    });
  }

  return (
    <div className={cn("grid gap-1", className)}>
      <label
        htmlFor={id}
        className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
      >
        Acting as
      </label>
      <select
        id={id}
        value={current}
        disabled={pending}
        onChange={(event) => choose(event.target.value)}
        className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
      >
        <option value="staff">{staffLabel}</option>
        <option value="patron">Patron</option>
      </select>
    </div>
  );
}
