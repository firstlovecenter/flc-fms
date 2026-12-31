import { ClipboardCheck } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { getCheckInQueue } from "@/actions/checkin.actions";
import CheckInQueue from "@/components/checkin/CheckInQueue";

export default async function CheckInPage() {
  await requirePerm("checkin:perform");
  const bookings = await getCheckInQueue();

  return (
    <div className="w-full max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-[color-mix(in_oklab,var(--brand)_12%,transparent)]">
          <ClipboardCheck size={20} className="text-[var(--brand)]" />
        </div>
        <div>
          <h1 className="page-title">Check-In / Check-Out</h1>
          <p className="page-subtitle">Today&apos;s approved bookings — check in arrivals and check out departures.</p>
        </div>
      </div>

      <CheckInQueue bookings={bookings} />
    </div>
  );
}
