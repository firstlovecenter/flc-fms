import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import PublicShell from "@/components/public/PublicShell";
import GuestPageHero from "@/components/public/GuestPageHero";
import StoreroomHandoverFlow from "@/components/public/StoreroomHandoverFlow";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Storeroom — Collect or return items",
  robots: { index: false, follow: false },
};

export default async function StoreroomQrPage(props: { params: Promise<{ token: string }> }) {
  const { token } = await props.params;
  const storeroom = await prisma.storeroom.findUnique({
    where: { qrToken: token },
    select: { name: true, description: true, isActive: true },
  });
  if (!storeroom || !storeroom.isActive) notFound();

  return (
    <PublicShell layout="top" current="checkin" maxWidth="md">
      <div className="space-y-6">
        <GuestPageHero
          eyebrow="Storeroom"
          title={storeroom.name}
          description={storeroom.description ?? "Collect or return the items you booked."}
        />
        <Card className="p-5 md:p-8">
          <StoreroomHandoverFlow qrToken={token} storeroomName={storeroom.name} />
        </Card>
      </div>
    </PublicShell>
  );
}
