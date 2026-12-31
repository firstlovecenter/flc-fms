import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import PatronNavbar from "@/components/patron/PatronNavbar";
import ImpersonationBanner from "@/components/ImpersonationBanner";
import BodyScope from "@/components/layout/BodyScope";
import { prisma } from "@/lib/db/prisma";

export default async function PatronLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session || session.role !== "PATRON") redirect("/patron/login");

  const initials = session.name.split(" ").map((w: string) => w[0]).slice(0,2).join("").toUpperCase();
  const account = await prisma.user.findUnique({ where: { id: session.sub }, select: { role: true, profilePicture: true } });

  return (
    <div className="surface-cool min-h-dvh overflow-x-clip bg-secondary">
      <BodyScope className="surface-cool" />
      {session.impersonatedBy && (
        <ImpersonationBanner
          adminName={session.impersonatedBy.name}
          targetName={session.name}
          targetRole="PATRON"
        />
      )}
      <PatronNavbar
        initials={initials}
        name={session.name}
        profilePicture={account?.profilePicture ?? undefined}
        canUseStaffContext={account?.role !== "PATRON"}
      />

      <main className="page-content mx-auto max-w-7xl">
        {children}
      </main>
    </div>
  );
}
