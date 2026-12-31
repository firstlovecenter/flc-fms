import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { formatDateTime } from "@/lib/utils";
import { DataTable } from "@/components/layout/DataTable";
import { ListPagination } from "@/components/layout/ListControls";
import { roleLabel } from "@/components/staff-shell/nav";
import PageHeader from "@/components/layout/PageHeader";

import { Card } from "@/components/ui/card";

export default async function AuditPage(props: { searchParams: Promise<{ page?: string; action?: string }> }) {
  const searchParams = await props.searchParams;
  await requireRole("SUPER_ADMIN");

  const page = Number(searchParams.page ?? 1);
  const take = 50;

  const where = searchParams.action ? { action: searchParams.action } : {};

  const [logs, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { name: true, role: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * take,
      take,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return (
    <div className="space-y-6">

      <PageHeader
        title="Audit Logs"
        description={`${total.toLocaleString()} entries. Nobody can change or remove them.`}
      />

      {/* Table */}
      <Card className="overflow-hidden p-0 gap-0">
        {logs.length === 0 ? (
          <div className="empty-state py-16">
            <p>No audit log entries.</p>
          </div>
        ) : (
          <DataTable>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap text-[0.8rem]">{formatDateTime(l.createdAt)}</td>
                    <td>
                      <span className="font-medium text-[var(--foreground)] ">
                        {l.user?.name ?? "System"}
                      </span>
                      {l.user?.role && (
                        <span className="text-[var(--muted-foreground)] ml-2 text-[0.75rem]">
                          ({roleLabel(l.user.role)})
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="bg-[var(--color-neutral-100)] px-2 py-0.5 rounded font-mono text-[var(--foreground)] text-[0.8rem]">
                        {l.action.replace("BISHOP", "OFFICIANT")}
                      </span>
                    </td>
                    <td>
                      {l.entity === "Bishop" ? "Officiant" : l.entity}
                      {l.entityId && (
                        <span className="text-[var(--muted-foreground)] ml-1">#{l.entityId.slice(-6)}</span>
                      )}
                    </td>
                    <td className="font-mono text-[0.75rem]">{l.ipAddress}</td>
                  </tr>
                ))}
              </tbody>
          </DataTable>
        )}
      </Card>

      <ListPagination page={page} pageSize={take} total={total} hrefFor={(p) => `/audit?page=${p}`} />
    </div>
  );
}
