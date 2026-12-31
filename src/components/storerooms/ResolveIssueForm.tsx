"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { resolveStoreroomReturnIssue } from "@/actions/storeroom.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ResolveIssueForm({ handoverId }: { handoverId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Mark resolved</Button>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await resolveStoreroomReturnIssue({ handoverId, note });
    setSaving(false);
    if ("error" in res) { setError(res.error ?? "Something went wrong."); return; }
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex gap-2">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="How was it resolved? e.g. booker paid for repair" autoFocus />
        <Button type="submit" size="sm" disabled={saving || note.trim().length < 3} className="gap-1.5">
          {saving && <Loader2 size={13} className="animate-spin" />} Resolve
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
