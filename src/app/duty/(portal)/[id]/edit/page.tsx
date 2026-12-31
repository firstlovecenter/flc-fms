import PageHeader from "@/components/layout/PageHeader";
import Link from "next/link";
import { format } from "date-fns";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/guards";
import { getActiveStaffForDuty, getDutyLogById } from "@/lib/duty/queries";
import EditDutyAssignmentForm from "@/components/duty/EditDutyAssignmentForm";

export default async function EditDutyAssignmentPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  await requirePerm("duty:manage");

  const log = await getDutyLogById(params.id);
  if (!log) notFound();
  if (log.status === "SIGNED_OFF") {
    notFound();
  }

  const staff = await getActiveStaffForDuty();

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: `/duty/${log.id}`, label: "Duty log" }}
        title="Edit assignment"
        description="Change the date or staff member for this duty."
      />

      <EditDutyAssignmentForm
        dutyLogId={log.id}
        formName={log.template.name}
        staff={staff}
        defaultDate={format(log.date, "yyyy-MM-dd")}
        defaultAssignedToId={log.assignedToId}
      />
    </div>
  );
}
