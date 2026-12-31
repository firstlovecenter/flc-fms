"use client";

import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CORPORATE_EVENT_TYPES } from "@/lib/corporate";

export const EMPTY_CORPORATE_FORM = {
  organisationName: "",
  taxId: "",
  contactName: "",
  contactRole: "",
  eventType: "",
  attendees: "",
};

export type CorporateForm = typeof EMPTY_CORPORATE_FORM;

const labelClass = "block text-sm font-medium text-[var(--slate)] mb-1";

export default function CorporateDetailsFields({
  value,
  onChange,
  askContactName,
  capacity,
}: {
  value: CorporateForm;
  onChange: (value: CorporateForm) => void;
  /** Off when the form already asks for the person's name. */
  askContactName: boolean;
  capacity?: number;
}) {
  const set = (field: keyof CorporateForm) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    onChange({ ...value, [field]: event.target.value });
  const tooMany = capacity !== undefined && Number(value.attendees) > capacity;

  return (
    <Card className="p-5 gap-4">
      <p className="text-sm font-semibold text-[var(--foreground)]">Organisation Details</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="corporate-name" className={labelClass}>Organisation Name *</label>
          <Input
            id="corporate-name"
            value={value.organisationName}
            onChange={set("organisationName")}
            autoComplete="organization"
            maxLength={150}
            placeholder="e.g. Volta Trading Ltd"
            required
          />
        </div>
        <div>
          <label htmlFor="corporate-tax-id" className={labelClass}>Tax ID (TIN)</label>
          <Input
            id="corporate-tax-id"
            value={value.taxId}
            onChange={set("taxId")}
            maxLength={30}
            placeholder="If you need it on your invoice"
          />
        </div>
        {askContactName && (
          <div>
            <label htmlFor="corporate-contact" className={labelClass}>Contact Person *</label>
            <Input
              id="corporate-contact"
              value={value.contactName}
              onChange={set("contactName")}
              maxLength={100}
              placeholder="Full name"
              required
            />
          </div>
        )}
        <div>
          <label htmlFor="corporate-role" className={labelClass}>
            {askContactName ? "Their Job Title" : "Your Job Title"}
          </label>
          <Input
            id="corporate-role"
            value={value.contactRole}
            onChange={set("contactRole")}
            autoComplete="organization-title"
            maxLength={100}
            placeholder="e.g. HR Manager"
          />
        </div>
        <div>
          <label htmlFor="corporate-event" className={labelClass}>Type of Event *</label>
          <NativeSelect
            id="corporate-event"
            className="w-full"
            value={value.eventType}
            onChange={set("eventType")}
            required
          >
            <option value="">Choose one…</option>
            {CORPORATE_EVENT_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label htmlFor="corporate-attendees" className={labelClass}>People Attending *</label>
          <Input
            id="corporate-attendees"
            type="number"
            inputMode="numeric"
            min={1}
            max={capacity}
            step={1}
            value={value.attendees}
            onChange={set("attendees")}
            aria-invalid={tooMany || undefined}
            aria-describedby={capacity === undefined ? undefined : "corporate-capacity"}
            placeholder="e.g. 80"
            required
          />
          {capacity !== undefined && (
            <p
              id="corporate-capacity"
              className={`mt-1 text-xs ${tooMany ? "text-red-700" : "text-[var(--muted-foreground)]"}`}
            >
              This venue holds up to {capacity.toLocaleString()} people.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
