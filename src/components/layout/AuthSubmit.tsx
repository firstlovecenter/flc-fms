"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** The one button of a sign-in screen. Reads the form's own state unless told `pending`. */
export default function AuthSubmit({
  children,
  pendingLabel,
  pending,
}: {
  children: string;
  pendingLabel: string;
  pending?: boolean;
}) {
  const form = useFormStatus();
  const busy = pending ?? form.pending;
  return (
    <Button type="submit" variant="brand" disabled={busy} className="w-full bg-red-600 hover:bg-red-700">
      {busy ? (
        <>
          <Loader2 className="animate-spin" aria-hidden /> {pendingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
