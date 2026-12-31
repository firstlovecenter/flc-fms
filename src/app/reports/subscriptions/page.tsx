import { requirePerm } from "@/lib/auth/guards";
import { listReportSubscriptions } from "@/actions/report-subscription.actions";
import SubscriptionManager from "@/components/reports/SubscriptionManager";
import PageHeader from "@/components/layout/PageHeader";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";

import { Card } from "@/components/ui/card";

export default async function ReportSubscriptionsPage() {
  await requirePerm("reports:manage_subscriptions");

  const subscriptions = await listReportSubscriptions();

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        back={{ href: "/reports", label: "Reports" }}
        title="Scheduled reports"
        description="Manage who receives report emails, and how often."
      />

      {/* Info banner */}
      <Card className="p-4 flex items-start gap-3 bg-blue-50 border-blue-200">
        <Mail size={18} className="text-blue-700 mt-0.5 shrink-0" />
        <div className="text-sm text-blue-700">
          <p className="font-semibold">How scheduled reports work</p>
          <p className="mt-1 text-blue-700">
            Each subscriber receives an email on the chosen cadence with a KPI summary and CSV attachments for each selected report type.
            Reports run automatically via cron: weekly (Mon 08:00), monthly (1st, 07:00), quarterly (Jan/Apr/Jul/Oct 1st), yearly (Jan 1).
          </p>
        </div>
      </Card>

      <SubscriptionManager initialSubscriptions={subscriptions as any} />
    </div>
  );
}
