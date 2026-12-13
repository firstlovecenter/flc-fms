import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { storeroomQrUrl } from "@/lib/storeroom";
import PrintButton from "@/components/storerooms/PrintButton";

export default async function StoreroomPosterPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  await requirePerm("storerooms:manage");

  const room = await prisma.storeroom.findUnique({ where: { id }, select: { name: true, qrToken: true } });
  if (!room) notFound();

  const url = storeroomQrUrl(room.qrToken);
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0B1B3F", light: "#FFFFFF" } });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <p className="text-sm text-[var(--muted)]">Print this and stick it on the storeroom door.</p>
        <PrintButton />
      </div>

      {/* Always light: this is a printed sheet. */}
      <div className="mx-auto max-w-[560px] rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-10 text-center text-[#0B1B3F] print:border-0 print:p-0">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#B08D3C]">Storeroom</p>
        <h1 className="mt-1 text-4xl font-bold" style={{ fontFamily: "var(--font-display)" }}>{room.name}</h1>
        <div className="mx-auto mt-8 w-[340px] max-w-full [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="mt-8 text-xl font-semibold">Collecting or returning booked items?</p>
        <ol className="mx-auto mt-3 max-w-sm space-y-1 text-left text-base">
          <li>1. Scan this code with your phone camera.</li>
          <li>2. Enter the phone number you booked with.</li>
          <li>3. Fill in the form — returns need a photo.</li>
          <li>4. Use the door code you receive.</li>
        </ol>
        <p className="mt-6 break-all text-xs text-[#6B7280]">{url}</p>
      </div>
    </div>
  );
}
