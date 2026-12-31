import PageHeader from "@/components/layout/PageHeader";
import Link from "next/link";
import { requirePerm } from "@/lib/auth/guards";
import CreateDutyTemplateForm from "@/components/duty/CreateDutyTemplateForm";

export const metadata = { title: "New Duty Form" };

export default async function NewDutyTemplatePage() {
  await requirePerm("duty:manage");

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/duty/templates", label: "Duty forms" }}
        title="New duty form"
        description="Define a reusable checklist or timed log. Staff will pick this when creating a duty."
      />

      <CreateDutyTemplateForm />
    </div>
  );
}
