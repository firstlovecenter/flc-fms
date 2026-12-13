import { requirePerm } from "@/lib/auth/guards";
import PageHeader from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import StoreroomForm from "@/components/storerooms/StoreroomForm";

export default async function NewStoreroomPage() {
  await requirePerm("storerooms:manage");
  return (
    <div className="space-y-5">
      <PageHeader back={{ href: "/storerooms", label: "Storerooms" }} title="New storeroom" className="mb-0" />
      <Card className="max-w-[640px] p-6">
        <StoreroomForm />
      </Card>
    </div>
  );
}
