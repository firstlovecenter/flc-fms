import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/empty";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-stone-50 p-4">
      <EmptyState
        className="max-w-lg"
        icon={<ShieldCheck />}
        title="You do not have access to this page"
        description="Your account does not include this area. Ask your facility manager if you need it."
        action={
          <Link href="/dashboard" className={buttonVariants()}>
            Go to the dashboard
          </Link>
        }
      />
    </main>
  );
}
