import PageHeader from "@/components/layout/PageHeader";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/guards";
import { getDutyTemplateById } from "@/lib/duty/queries";
import EditDutyTemplateForm from "@/components/duty/EditDutyTemplateForm";

export async function generateMetadata(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const template = await getDutyTemplateById(params.id);
  return { title: template ? `Edit ${template.name}` : "Edit duty form" };
}

export default async function EditDutyTemplatePage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  await requirePerm("duty:manage");

  const template = await getDutyTemplateById(params.id);
  if (!template) notFound();

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/duty/templates", label: "Duty forms" }}
        title="Edit duty form"
        description={template.name}
      />

      <EditDutyTemplateForm
        templateId={template.id}
        initialName={template.name}
        initialType={template.type}
        initialItems={template.items}
        assignmentCount={template._count.dutyLogs}
      />
    </div>
  );
}
