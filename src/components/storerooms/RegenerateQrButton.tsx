"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { regenerateStoreroomQr } from "@/actions/storeroom.actions";
import { Button } from "@/components/ui/button";

export default function RegenerateQrButton({ id }: { id: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [saving, setSaving] = useState(false);

  async function run() {
    setSaving(true);
    await regenerateStoreroomQr(id);
    setSaving(false);
    setArmed(false);
    router.push(`/storerooms/${id}/poster`);
  }

  return armed ? (
    <div className="flex gap-2">
      <Button variant="destructive" size="sm" onClick={run} disabled={saving}>{saving ? "Generating…" : "Yes, replace QR code"}</Button>
      <Button variant="ghost" size="sm" onClick={() => setArmed(false)}>Cancel</Button>
    </div>
  ) : (
    <Button variant="outline" size="sm" onClick={() => setArmed(true)}>Make a new QR code</Button>
  );
}
