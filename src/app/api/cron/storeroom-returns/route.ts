import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { BOOKING_ITEMS_INCLUDE, bookingSmsPhone, handoverWindow } from "@/lib/storeroom";
import { notifyStoreroomReturnOverdue } from "@/lib/notifications/sms";
import { sendPushToStaffWithPermission } from "@/lib/notifications/push";

/**
 * Cron endpoint: one SMS reminder to bookers whose storeroom items are past
 * their return time, plus a push to check-in staff.
 *
 * Call every 15–30 minutes alongside the other crons.
 * GET /api/cron/storeroom-returns?secret=<CRON_SECRET>
 */
export async function GET(req: NextRequest) {
  const expected = process.env.CRON_SECRET;
  const querySecret = req.nextUrl.searchParams.get("secret");
  const headerSecret = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!expected || (querySecret !== expected && headerSecret !== expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const candidates = await prisma.booking.findMany({
    where: { itemStatus: "PICKED_UP", deletedAt: null, returnReminderSentAt: null },
    include: {
      ...BOOKING_ITEMS_INCLUDE,
      patron: { select: { phone: true } },
      user: { select: { phone: true } },
      handovers: { include: { storeroom: true } },
    },
  });

  let reminded = 0;
  for (const b of candidates) {
    // Storerooms this booking still has items out from.
    const outstanding = b.handovers.filter(
      (h) => h.type === "PICKUP" && !b.handovers.some((r) => r.type === "RETURN" && r.storeroomId === h.storeroomId),
    );
    const overdue = outstanding
      .map((h) => ({ room: h.storeroom, dueAt: handoverWindow(b, h.storeroom).returnDueAt }))
      .filter((o) => o.dueAt < now);
    if (overdue.length === 0) continue;

    // Claim first so overlapping cron runs don't double-send.
    const claimed = await prisma.booking.updateMany({
      where: { id: b.id, returnReminderSentAt: null },
      data: { returnReminderSentAt: now },
    });
    if (claimed.count === 0) continue;

    const phone = bookingSmsPhone(b);
    const first = overdue[0];
    if (phone) {
      await notifyStoreroomReturnOverdue({
        phone,
        bookingTitle: b.title,
        storeroomName: first.room.name,
        dueAt: first.dueAt,
      }).catch((e) => console.error("[cron storeroom-returns] SMS failed:", e));
    }
    sendPushToStaffWithPermission("checkin:perform", {
      title: "Storeroom items overdue",
      body: `Items for "${b.title}" were due back at ${first.room.name}.`,
      url: `/bookings/${b.id}`,
      tag: `storeroom-overdue-${b.id}`,
    });
    reminded++;
  }

  return NextResponse.json({ ok: true, checked: candidates.length, reminded });
}
