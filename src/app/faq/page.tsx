import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import PublicShell from "@/components/public/PublicShell";
import VisitorHero from "@/components/public/VisitorHero";
import BookingFaq from "@/components/bookings/BookingFaq";

export const metadata: Metadata = {
  title: "Help",
  description: "Answers to the questions visitors ask most often.",
};

export default function FaqPage() {
  return (
    <PublicShell
      current="help"
      maxWidth="md"
      hero={
        <VisitorHero
          eyebrow={
            <>
              <LifeBuoy aria-hidden />
              Help
            </>
          }
          title="How can we help?"
          subtitle="The questions visitors ask most often. The full terms are in the booking form."
        />
      }
    >
      <BookingFaq title="Common questions" />
      <aside className="mt-10 rounded-2xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-bold text-stone-900">Still need a hand?</h2>
        <p className="mt-2 text-sm text-stone-600">
          Tell us what is on your mind and leave your details if you would like a reply.
        </p>
        <Link href="/feedback" className="mt-4 inline-block font-semibold text-red-700 underline">
          Send us a message
        </Link>
      </aside>
    </PublicShell>
  );
}
