"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Shield, Save } from "lucide-react";
import { updateStaffPermissions } from "@/actions/staff.actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  PERMISSION_GROUPS,
  PRESET_OPTIONS,
  type PermissionSet,
  type Permission,
} from "@/lib/permissions";

interface Props {
  staffId: string;
  staffName: string;
  currentPermissions: PermissionSet;
}

export default function PermissionsEditor({ staffId, staffName, currentPermissions }: Props) {
  const router = useRouter();
  const [perms, setPerms] = useState<PermissionSet>(currentPermissions);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(key: Permission) {
    setPerms((p) => ({ ...p, [key]: !p[key] }));
    setSaved(false);
  }

  function applyPreset(value: string) {
    const preset = PRESET_OPTIONS.find((p) => p.value === value);
    if (!preset) return;
    setPerms({ ...preset.permissions });
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const result = await updateStaffPermissions(staffId, perms);
    if ("error" in result && result.error) {
      setError(result.error as string);
    } else {
      setSaved(true);
      router.refresh();
    }
    setSaving(false);
  }

  const enabledCount = Object.values(perms).filter(Boolean).length;
  const totalCount = Object.keys(perms).length;

  return (
    <div className="space-y-4">
      {/* Summary + presets */}
      <Card className="p-4 gap-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-sm text-[var(--slate)]">
            <Shield size={16} className="text-[var(--brand)]" />
            <span>
              <strong>{enabledCount}</strong> of <strong>{totalCount}</strong> permissions enabled for{" "}
              <strong>{staffName}</strong>
            </span>
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
            Apply a preset
          </p>
          <div className="flex flex-wrap gap-2">
            {PRESET_OPTIONS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => applyPreset(preset.value)}
                title={preset.description}
                className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--slate)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-[var(--muted-foreground)]">
            Presets fill the toggles below as a starting point — fine-tune any individual permission afterwards.
          </p>
        </div>
      </Card>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Permission groups */}
      {PERMISSION_GROUPS.map((group) => (
        <Card key={group.title} className="p-5">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">{group.title}</h3>
          <div className="space-y-3">
            {group.permissions.map(({ key, label, description }) => (
              <label key={key} className="group flex cursor-pointer items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[var(--foreground)] group-hover:text-[var(--brand)]">{label}</p>
                  <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={perms[key]}
                  onClick={() => toggle(key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    perms[key] ? "bg-[var(--brand)]" : "bg-[var(--border-dark)]"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      perms[key] ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </label>
            ))}
          </div>
        </Card>
      ))}

      <div className="flex items-center gap-3">
        <Button type="button" onClick={handleSave} disabled={saving} className="gap-2">
          <Save size={16} />
          {saving ? "Saving…" : saved ? "✓ Saved" : "Save Permissions"}
        </Button>
        {saved && <p className="text-sm text-emerald-700 font-medium">Changes saved.</p>}
      </div>
    </div>
  );
}
