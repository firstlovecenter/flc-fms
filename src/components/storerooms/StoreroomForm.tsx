"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { createStoreroom, updateStoreroom } from "@/actions/storeroom.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface StoreroomFormValues {
  name: string;
  description: string;
  accessCode: string;
  pickupLeadMinutes: number;
  returnGraceMinutes: number;
  isActive: boolean;
}

export default function StoreroomForm({ id, defaultValues }: { id?: string; defaultValues?: StoreroomFormValues }) {
  const router = useRouter();
  const [showCode, setShowCode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const data = {
      name: String(fd.get("name") ?? ""),
      description: String(fd.get("description") ?? "") || null,
      accessCode: String(fd.get("accessCode") ?? "") || null,
      pickupLeadMinutes: Number(fd.get("pickupLeadMinutes")),
      returnGraceMinutes: Number(fd.get("returnGraceMinutes")),
      isActive: fd.get("isActive") === "on",
    };
    const res = id ? await updateStoreroom(id, data) : await createStoreroom(data);
    setSaving(false);
    if ("error" in res) { setError(res.error ?? "Something went wrong."); return; }
    router.push("/storerooms");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && <div className="alert alert-error">{error}</div>}

      <div>
        <Label htmlFor="sr-name">Name *</Label>
        <Input id="sr-name" name="name" required minLength={2} defaultValue={defaultValues?.name} placeholder="e.g. Creative Storeroom" />
      </div>
      <div>
        <Label htmlFor="sr-desc">Instructions for bookers</Label>
        <Textarea id="sr-desc" name="description" rows={2} defaultValue={defaultValues?.description}
          placeholder="Shown on the QR page, e.g. Ground floor, behind the Front Office." />
      </div>

      <div>
        <Label htmlFor="sr-code">Door code</Label>
        <div className="flex gap-2">
          <Input id="sr-code" name="accessCode" type={showCode ? "text" : "password"} autoComplete="off"
            defaultValue={defaultValues?.accessCode} placeholder="Smart-lock code" className="font-mono" />
          <Button type="button" variant="outline" onClick={() => setShowCode((s) => !s)} aria-label={showCode ? "Hide code" : "Show code"}>
            {showCode ? <EyeOff size={15} /> : <Eye size={15} />}
          </Button>
        </div>
        <p className="mt-1 text-xs text-[var(--muted-foreground)]">
          Shown to the booker and sent by SMS once they submit a collection or return. When you change the code on the lock, update it here too.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="sr-lead">Collection opens (minutes before booking starts)</Label>
          <Input id="sr-lead" name="pickupLeadMinutes" type="number" min={0} required defaultValue={defaultValues?.pickupLeadMinutes ?? 60} />
        </div>
        <div>
          <Label htmlFor="sr-grace">Return due (minutes after booking ends)</Label>
          <Input id="sr-grace" name="returnGraceMinutes" type="number" min={0} required defaultValue={defaultValues?.returnGraceMinutes ?? 120} />
        </div>
      </div>
      <p className="-mt-2 text-xs text-[var(--muted-foreground)]">
        These are defaults. A booking manager can set different times for any single booking from its booking page.
      </p>

      <label className="flex cursor-pointer items-center gap-3">
        <input name="isActive" type="checkbox" className="h-4 w-4 accent-[var(--foreground)]" defaultChecked={defaultValues?.isActive ?? true} />
        <span className="text-sm font-medium text-[var(--foreground)]">Active (QR code works)</span>
      </label>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={saving} className="flex-1">{saving ? "Saving…" : id ? "Save changes" : "Create storeroom"}</Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
      </div>
    </form>
  );
}
