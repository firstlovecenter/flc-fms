import PageHeader from "@/components/layout/PageHeader";
import Link from "next/link";
import { format } from "date-fns";
import { requirePerm } from "@/lib/auth/guards";
import { getActiveStaffForDuty, getDutyTemplates } from "@/lib/duty/queries";
import AssignDutyForm from "@/components/duty/AssignDutyForm";

import { Card } from "@/components/ui/card";

export const metadata = { title: "Create Duty" };

export default async function CreateDutyPage() {
  await requirePerm("duty:manage");

  const [templates, staff] = await Promise.all([
    getDutyTemplates(),
    getActiveStaffForDuty(),
  ]);

  if (templates.length === 0) {
    return (
      <Card className="p-8 text-center gap-3">
        <p className="text-[var(--muted-foreground)]">No duty forms available yet.</p>
        <Link href="/duty/templates/new" className="text-[var(--brand)] hover:underline text-sm">
          Create a duty form (facility manager)
        </Link>
        <Link href="/duty" className="block text-[var(--brand)] hover:underline text-sm">
          Back to duty logs
        </Link>
      </Card>
    );
  }

  if (staff.length === 0) {
    return (
      <Card className="p-8 text-center">
        <p className="text-[var(--muted-foreground)]">No active staff to assign.</p>
        <Link href="/duty" className="text-[var(--brand)] hover:underline mt-4 inline-block">
          Back to duty logs
        </Link>
      </Card>
    );
  }

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/duty", label: "Duty logs" }}
        title="Create duty"
        description="Assign a staff member to a duty form for a specific date."
      />

      <AssignDutyForm
        templates={templates.map((t) => ({ id: t.id, name: t.name, type: t.type }))}
        staff={staff}
        defaultDate={format(new Date(), "yyyy-MM-dd")}
      />
    </div>
  );
}
