import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

/** The heading of a visitor page that is a form or a task rather than a listing. */
export default function GuestPageHero({
  eyebrow,
  title,
  description,
  back,
  children,
}: {
  eyebrow: string;
  title: string;
  description: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <div>
      {back && (
        <Link
          href={back.href}
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm text-stone-600 hover:text-red-700"
        >
          <ArrowLeft size={16} aria-hidden />
          {back.label}
        </Link>
      )}
      <p className="text-xs font-semibold uppercase tracking-widest text-red-700">{eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-stone-600">{description}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
