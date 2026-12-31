"use client";

import { useBookingContent } from "@/hooks/use-booking-content";

type BookingFaqProps = {
  title?: string;
};

export default function BookingFaq({
  title,
}: BookingFaqProps) {
  const content = useBookingContent();
  const sectionTitle = title ?? content.bookingFaqTitle;

  return (
    <section className="rounded-2xl border border-stone-200 bg-white px-6 py-2">
      <h2 className="border-b border-stone-200 py-4 text-lg font-bold">{sectionTitle}</h2>
      <dl className="divide-y divide-stone-200">
        {content.bookingFaq.map((item) => (
          <div key={item.question} className="py-4">
            <dt className="font-semibold text-stone-900">{item.question}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-stone-600">{item.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
