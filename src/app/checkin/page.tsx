import PageHeader from "@/components/layout/PageHeader";
import { ClipboardCheck } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { getCheckInQueue } from "@/actions/checkin.actions";
import CheckInQueue from "@/components/checkin/CheckInQueue";

export default async function CheckInPage() {
  await requirePerm("checkin:perform");
  const bookings = await getCheckInQueue();

  return (
    <div className="page-narrow-lg space-y-6">
      <PageHeader
        title="Check-In"
        description="Today's approved bookings. Check in arrivals and check out departures."
      />

      <CheckInQueue bookings={bookings} />
    </div>
  );
}
