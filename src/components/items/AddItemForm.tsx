"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBookableItem, updateBookableItem } from "@/actions/bookable-items.actions";
import { Plus, X } from "lucide-react";
import MediaUploader from "@/components/ui/MediaUploader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function AddItemForm({ defaultValues, itemId, storerooms = [] }: {
  storerooms?: { id: string; name: string }[];
  defaultValues?: Partial<{
    storeroomId: string | null;
    isPublic: boolean;
    name: string; description: string; unit: string; pricePerUnit: string;
    quantity: number; tags: string[]; isActive: boolean; sortOrder: number;
    requiresBookingTerms: boolean; requiresItemBookingTerms: boolean;
  }>;
  itemId?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>(defaultValues?.tags ?? []);
  const [images, setImages] = useState<string[]>([]);

  function addTag() {
    const t = tagInput.trim().toLowerCase();
    if (t && !tags.includes(t)) setTags(prev => [...prev, t]);
    setTagInput("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const data = {
      name:         fd.get("name") as string,
      description:  fd.get("description") as string || undefined,
      unit:         fd.get("unit") as string,
      pricePerUnit: Number(fd.get("pricePerUnit")),
      quantity:     Number(fd.get("quantity")),
      sortOrder:    Number(fd.get("sortOrder") ?? 0),
      isActive:     fd.get("isActive") === "on",
      isPublic:     fd.get("isPublic") === "on",
      requiresBookingTerms: fd.get("requiresBookingTerms") === "on",
      requiresItemBookingTerms: fd.get("requiresItemBookingTerms") === "on",
      storeroomId:  (fd.get("storeroomId") as string) || null,
      tags,
      images,
    };
    const result = itemId ? await updateBookableItem(itemId, data) : await createBookableItem(data);
    setLoading(false);
    if (result && "error" in result) { setError(result.error as string); return; }
    router.push("/items");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <Label htmlFor="item-name">Item Name *</Label>
          <Input id="item-name" name="name" required defaultValue={defaultValues?.name} placeholder="e.g. Plastic Chair, Tent 10x10, PA System" />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="item-description">Description</Label>
          <Textarea id="item-description" name="description" rows={2} defaultValue={defaultValues?.description} placeholder="Brief description visible to guests" />
        </div>
        <div>
          <Label htmlFor="item-unit">Unit *</Label>
          <Input id="item-unit" name="unit" required defaultValue={defaultValues?.unit ?? "piece"} placeholder="piece, set, day, microphone..." />
          <p className="text-xs text-[var(--muted-foreground)] mt-1">What counts as one unit? Shown as &quot;GH₵X / {"{unit}"}&quot;</p>
        </div>
        <div>
          <Label htmlFor="item-price">Donation per Unit (GH₵) *</Label>
          <Input id="item-price" name="pricePerUnit" type="number" step="0.01" min="0" required defaultValue={defaultValues?.pricePerUnit ?? "0"} />
        </div>
        <div>
          <Label htmlFor="item-quantity">Stock Quantity *</Label>
          <Input id="item-quantity" name="quantity" type="number" min="1" required defaultValue={defaultValues?.quantity ?? 1} />
          <p className="text-xs text-[var(--muted-foreground)] mt-1">Total units available for booking</p>
        </div>
        <div>
          <Label htmlFor="item-sort-order">Sort Order</Label>
          <Input id="item-sort-order" name="sortOrder" type="number" defaultValue={defaultValues?.sortOrder ?? 0} />
          <p className="text-xs text-[var(--muted-foreground)] mt-1">Lower = appears earlier in catalog</p>
        </div>
      </div>

      {/* Storeroom */}
      <div>
        <Label htmlFor="item-storeroom">Storeroom</Label>
        <select
          id="item-storeroom"
          name="storeroomId"
          defaultValue={defaultValues?.storeroomId ?? ""}
          className="h-9 w-full rounded-md border border-[var(--border)] bg-transparent px-3 text-sm text-[var(--foreground)]"
        >
          <option value="">Not kept in a self-service storeroom</option>
          {storerooms.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">Bookers collect and return this item themselves by scanning the storeroom&apos;s QR code.</p>
      </div>

      {/* Tags */}
      <div>
        <Label htmlFor="item-tags">Tags</Label>
        <div className="flex gap-2">
          <Input
            id="item-tags"
            className="flex-1"
            placeholder="Type a tag and press Add (e.g. audio, outdoor, furniture)"
            value={tagInput}
            onChange={e => setTagInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }}
          />
          <Button type="button" variant="outline" onClick={addTag} className="gap-1">
            <Plus size={14} /> Add
          </Button>
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {tags.map(t => (
              <span key={t} className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium"
                style={{ background: "var(--secondary)", color: "var(--foreground)", border: "1px solid var(--border)" }}>
                {t}
                <button type="button" onClick={() => setTags(prev => prev.filter(x => x !== t))}>
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Active toggle */}
      <label className="flex items-center gap-3 cursor-pointer">
        <input name="isActive" type="checkbox" className="w-4 h-4 accent-[var(--foreground)]" defaultChecked={defaultValues?.isActive !== false} />
        <span className="text-sm font-medium text-[var(--foreground)]">Active (can be booked)</span>
      </label>
      <label className="flex items-center gap-3 cursor-pointer -mt-2">
        <input name="isPublic" type="checkbox" className="w-4 h-4 accent-[var(--foreground)]" defaultChecked={defaultValues?.isPublic !== false} />
        <span className="text-sm font-medium text-[var(--foreground)]">Show in public catalog</span>
        <span className="text-xs text-[var(--muted-foreground)]">Untick for staff/department-only items</span>
      </label>

      <div className="space-y-2 rounded-xl border border-[var(--border)] bg-white p-4">
        <p className="text-xs uppercase tracking-wide font-semibold text-[var(--muted-foreground)]">Terms Mapping</p>
        <label className="flex items-center gap-2 text-sm text-[var(--foreground)]">
          <input
            name="requiresBookingTerms"
            type="checkbox"
            defaultChecked={defaultValues?.requiresBookingTerms === true}
          />
          Require Booking Terms and Conditions
        </label>
        <label className="flex items-center gap-2 text-sm text-[var(--foreground)]">
          <input
            name="requiresItemBookingTerms"
            type="checkbox"
            defaultChecked={defaultValues?.requiresItemBookingTerms ?? true}
          />
          Require Item Booking Terms
        </label>
      </div>

      {/* Images */}
      <MediaUploader
        mediaType="item"
        mediaId={itemId}
        images={images}
        onImagesChange={setImages}
        max={4}
        label="Item Images"
        showMain
      />

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={loading} variant="default" className="flex-1">
          {loading ? (itemId ? "Updating…" : "Saving…") : (itemId ? "Update Item" : "Save Item")}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
