import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/brand/Logo";

/** The card every sign-in, sign-up and password screen sits in. */
export default function AuthShell({
  title,
  description,
  footer,
  children,
}: {
  title: string;
  description: ReactNode;
  /** The line under the form, such as the way to another screen. */
  footer?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-br from-red-50 to-white p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg sm:p-8">
        <Link
          href="/"
          aria-label="First Love Center home"
          className="mx-auto mb-6 flex w-fit rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          <Logo size={48} />
        </Link>
        <h1 className="mb-2 text-center text-2xl font-semibold text-neutral-800">{title}</h1>
        <p className="mb-6 text-center text-neutral-600">{description}</p>
        {children}
        {footer && <div className="mt-6 text-center text-sm text-neutral-600">{footer}</div>}
      </div>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-6 items-center gap-1.5 text-sm text-neutral-600 hover:text-neutral-950"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to the website
      </Link>
    </main>
  );
}

export const authLinkClass = "font-medium text-red-600 hover:underline";

export function AuthError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      {children}
    </div>
  );
}
