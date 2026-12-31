"use client";

import { useState, useEffect } from "react";
import { useModalBehavior } from "@/hooks/use-modal-behavior";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { UserPlus, X } from "lucide-react";
import { createPatron } from "@/actions/patron.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AddPatronModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    setSaving(true);
    const result = await createPatron({
      name:  fd.get("name") as string,
      email: fd.get("email") as string,
      phone: fd.get("phone") as string,
    });
    setSaving(false);
    if ("error" in result) { setError(result.error ?? "Failed."); return; }
    setCreated(true);
    router.refresh();
  }

  useModalBehavior(open, handleClose);

  function handleClose() {
    setOpen(false);
    setCreated(false);
    setError(null);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} className="gap-2">
        <UserPlus size={16} /> Add Patron
      </Button>

      {open && mounted && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm overflow-y-auto overscroll-contain">
          <div className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-lg border bg-card shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
              <h2 className="text-lg font-semibold text-[var(--foreground)]">Add Patron</h2>
              <button onClick={handleClose} aria-label="Close" className="flex size-9 items-center justify-center rounded-full text-[var(--muted-foreground)] hover:bg-muted hover:text-[var(--foreground)]">
                <X size={18} />
              </button>
            </div>

            {created ? (
              <div className="p-6 space-y-4">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
                  <p className="text-emerald-700 font-semibold mb-1">Patron account created!</p>
                  <p className="text-sm text-emerald-700">Login credentials have been sent via SMS and email.</p>
                </div>
                <Button onClick={handleClose} className="w-full">Done</Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">{error}</div>
                )}
                <div>
                  <Label htmlFor="add-patron-name">Full Name *</Label>
                  <Input id="add-patron-name" name="name" required minLength={2} placeholder="Ama Boateng" />
                </div>
                <div>
                  <Label htmlFor="add-patron-email">Email *</Label>
                  <Input id="add-patron-email" name="email" type="email" required placeholder="ama@email.com" />
                </div>
                <div>
                  <Label htmlFor="add-patron-phone">Phone *</Label>
                  <Input id="add-patron-phone" name="phone" type="tel" required minLength={9} placeholder="+233..." />
                </div>
                <p className="text-xs text-[var(--muted-foreground)]">A temporary password will be generated and sent to the patron via SMS and email.</p>
                <div className="flex gap-3 pt-2">
                  <Button type="submit" disabled={saving} className="flex-1">
                    {saving ? "Creating…" : "Create Patron"}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleClose}>Cancel</Button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
