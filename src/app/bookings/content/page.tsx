import PageHeader from "@/components/layout/PageHeader";
import { requirePerm } from "@/lib/auth/guards";
import { getBookingContent } from "@/lib/booking-content";
import BookingContentEditor from "@/components/bookings/BookingContentEditor";

export default async function BookingContentPage() {
  await requirePerm("bookings:manage_content");
  const content = await getBookingContent();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Booking Content"
        description="Edit the booking FAQs, venue booking terms and item or package booking terms."
      />

      <BookingContentEditor initialContent={content} />
    </div>
  );
}
