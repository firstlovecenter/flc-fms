import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Shield, Key } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button-variants";
import StaffRowActions from "@/components/staff/StaffRowActions";

interface Props { params: Promise<{ id: string }> }

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN:      "Super Admin",
  FACILITY_MANAGER: "Facility Manager",
  VICAR:            "Vicar",
  BOOKING_MANAGER:  "Booking Manager",
  STAFF:            "Staff",
};

export default async function StaffDetailPage(props: Props) {
  const params = await props.params;
  const session = await requirePerm("staff:manage");

  const member = await prisma.user.findFirst({
    where: { id: params.id, role: { not: "PATRON" } },
    select: {
      id: true, name: true, email: true, phone: true,
      profilePicture: true,
      role: true, isActive: true, permissions: true,
      lastLoginAt: true, createdAt: true,
    },
  });

  if (!member) notFound();

  const recentAudit = await prisma.auditLog.findMany({
    where: { userId: member.id },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { action: true, entity: true, createdAt: true },
  });

  return (
    <div className="max-w-3xl space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-3">
        <Link
          href="/staff"
          aria-label="Back to staff"
          className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "text-[var(--muted-foreground)]")}
        >
          <ArrowLeft size={20} />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-[var(--foreground)]">{member.name}</h1>
          <p className="text-sm text-[var(--muted-foreground)]">{ROLE_LABELS[member.role] ?? member.role}</p>
        </div>
        <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${
          member.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
        }`}>
          {member.isActive ? "Active" : "Inactive"}
        </span>
      </div>

      {/* Profile card */}
      <div className="bg-white rounded-xl border border-border shadow-sm p-6 grid sm:grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider mb-1">Email</p>
          <p className="font-medium text-[var(--foreground)]">{member.email}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider mb-1">Phone</p>
          <p className="font-medium text-[var(--foreground)]">{member.phone ?? "—"}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider mb-1">Joined</p>
          <p className="font-medium text-[var(--foreground)]">{format(member.createdAt, "dd MMM yyyy")}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider mb-1">Last login</p>
          <p className="font-medium text-[var(--foreground)]">
            {member.lastLoginAt ? format(member.lastLoginAt, "dd MMM yyyy, HH:mm") : "Never"}
          </p>
        </div>
      </div>

      {/* Action buttons */}
      <div className="bg-white rounded-xl border border-border shadow-sm p-5">
        <h2 className="text-sm font-semibold text-[var(--foreground)] mb-4">Actions</h2>
        <div className="flex flex-wrap gap-3">
          {member.role !== "SUPER_ADMIN" && (
            <Link
              href={`/staff/${member.id}/permissions`}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
            >
              <Shield size={15} />
              Edit Permissions
            </Link>
          )}
          {/* Deactivate / Reactivate + Password reset via row actions component */}
          <StaffRowActions
            userId={member.id}
            name={member.name}
            email={member.email}
            phone={member.phone}
            inactive={!member.isActive}
            role={member.role}
            profilePicture={member.profilePicture}
            currentUserRole={session.role}
            canManage={
              member.id !== session.sub &&
              (session.role === "SUPER_ADMIN" || (member.role !== "FACILITY_MANAGER" && member.role !== "SUPER_ADMIN"))
            }
          />
        </div>
      </div>

      {/* Recent activity */}
      {recentAudit.length > 0 && (
        <div className="bg-white rounded-xl border border-border shadow-sm p-5">
          <h2 className="text-sm font-semibold text-[var(--foreground)] mb-3">Recent Activity</h2>
          <ul className="space-y-2">
            {recentAudit.map((log, i) => (
              <li key={i} className="flex items-center justify-between text-sm">
                <span>
                  <span className="font-medium text-[var(--foreground)]">{log.action}</span>
                  {" "}
                  <span className="text-[var(--muted-foreground)]">on {log.entity}</span>
                </span>
                <span className="text-xs text-[var(--muted-foreground)]">{format(log.createdAt, "dd MMM, HH:mm")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
