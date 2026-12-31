import { MessageSquare } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import FeedbackCard from "@/components/feedback/FeedbackCard";
import { FilterPills } from "@/components/layout/ListControls";
import { EmptyState } from "@/components/ui/empty";
import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/ui/StatCard";

const STATUS_FILTERS = [
  { value: "ALL", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "IN_REVIEW", label: "In review" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
].map((option) => ({ ...option, href: `/feedback?status=${option.value}` }));

export default async function FeedbackStaffList({
  searchParams,
  canManage,
}: {
  searchParams: { status?: string };
  canManage: boolean;
}) {
  const where = {
    ...(searchParams.status && searchParams.status !== "ALL"
      ? { status: searchParams.status as "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED" }
      : {}),
  };

  const [items, summary] = await Promise.all([
    prisma.facilityFeedback.findMany({
      where,
      include: { facility: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.facilityFeedback.groupBy({
      by: ["status"],
      where: {},
      _count: true,
    }),
  ]);

  const open = summary.find((s) => s.status === "OPEN")?._count ?? 0;
  const inReview = summary.find((s) => s.status === "IN_REVIEW")?._count ?? 0;
  const resolved = summary.find((s) => s.status === "RESOLVED")?._count ?? 0;
  const activeStatus = searchParams.status ?? "ALL";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Complaints & feedback"
        description={`${items.length} submission${items.length !== 1 ? "s" : ""} to review`}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Open" value={open} attention={open > 0} />
        <StatCard label="In review" value={inReview} />
        <StatCard label="Resolved" value={resolved} />
      </div>

      <FilterPills label="Status" options={STATUS_FILTERS} value={activeStatus} />

      {items.length === 0 ? (
        <EmptyState
          icon={<MessageSquare />}
          title="No feedback here"
          description="Messages from visitors and patrons will show in this list."
        />
      ) : (
        <div className="grid gap-3">
          {items.map((item, idx) => (
            <FeedbackCard key={item.id} item={item} canManage={canManage} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
