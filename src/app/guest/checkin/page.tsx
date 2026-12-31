import PublicShell from "@/components/public/PublicShell";
import GuestCheckInFlow from "@/components/public/GuestCheckInFlow";
import GuestPageHero from "@/components/public/GuestPageHero";

import { Card } from "@/components/ui/card";

export const metadata = {
  title: "Check in",
  description: "Check in for your booking at First Love Center",
};

export default function GuestCheckInPage() {
  return (
    <PublicShell current="checkin" maxWidth="sm">
      <div className="space-y-8">
        <GuestPageHero
          eyebrow="On the day"
          title="Check in for your booking"
          description="Find your booking with the phone number you booked with, then ask to be checked in. Our team will confirm you have arrived."
        />
        <Card className="rounded-2xl p-6 md:p-8">
          <GuestCheckInFlow />
        </Card>
      </div>
    </PublicShell>
  );
}
