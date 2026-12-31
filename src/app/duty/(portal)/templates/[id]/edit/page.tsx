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
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <div>
        <Link href="/duty/templates" className="text-sm text-[var(--brand)] hover:underline">
          ← Duty forms
        </Link>
        <h1 className="text-2xl font-bold text-[var(--foreground)] mt-2">Edit duty form</h1>
      </div>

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
