import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import PageHeader from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button-variants";
import StoreroomForm from "@/components/storerooms/StoreroomForm";
import RegenerateQrButton from "@/components/storerooms/RegenerateQrButton";

export default async function EditStoreroomPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  await requirePerm("storerooms:manage");

  const room = await prisma.storeroom.findUnique({
    where: { id },
    include: { items: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
  });
  if (!room) notFound();

  return (
    <div className="space-y-5">
      <PageHeader
        back={{ href: "/storerooms", label: "Storerooms" }}
        title={room.name}
        actions={<Link href={`/storerooms/${room.id}/poster`} className={buttonVariants({ variant: "outline" })}>Print QR poster</Link>}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,640px)_1fr] lg:items-start">
        <Card className="p-6">
          <StoreroomForm
            id={room.id}
            defaultValues={{
              name: room.name,
              description: room.description ?? "",
              accessCode: room.accessCode ?? "",
              pickupLeadMinutes: room.pickupLeadMinutes,
              returnGraceMinutes: room.returnGraceMinutes,
              isActive: room.isActive,
            }}
          />
        </Card>
        <div className="space-y-5">
          <Card className="gap-2 p-5">
            <h2 className="font-semibold text-[var(--foreground)]">Items kept here</h2>
            {room.items.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">No items yet. Set the storeroom on each item under Items &amp; Packages.</p>
            ) : (
              <ul className="text-sm text-[var(--slate)]">
                {room.items.map((i) => (
                  <li key={i.id}><Link href={`/items/${i.id}/edit`} className="hover:underline">{i.name}</Link></li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="gap-2 p-5">
            <h2 className="font-semibold text-[var(--foreground)]">QR code</h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              If a poster is lost or misused, make a new QR code. Old posters stop working immediately, so reprint straight away.
            </p>
            <RegenerateQrButton id={room.id} />
          </Card>
        </div>
      </div>
    </div>
  );
}
