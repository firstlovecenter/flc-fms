import PageHeader from "@/components/layout/PageHeader";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import MaintenanceForm from "@/components/maintenance/MaintenanceForm";

export default async function NewMaintenancePage(
  props: {
    searchParams: Promise<{ taskId?: string; title?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  await requirePerm("maintenance:create");

  const facilities = await prisma.facility.findMany({
    where: { isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/maintenance", label: "Maintenance" }}
        title="New maintenance request"
        description="The facility will be locked from bookings until this is resolved."
      />
      <MaintenanceForm
        facilities={facilities}
        initialTitle={searchParams.title}
        taskId={searchParams.taskId}
      />
    </div>
  );
}
