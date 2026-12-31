"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import AuthShell, { authLinkClass } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/button";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export default function OfflinePage() {
  const online = useSyncExternalStore(
    subscribe,
    () => window.navigator.onLine,
    () => false
  );

  return (
    <AuthShell
      title={online ? "You are back online" : "You are offline"}
      description={
        online
          ? "Your connection has returned. Load the page again to carry on."
          : "We could not reach the network. Check your connection, then try again."
      }
      footer={
        <Link href="/login" className={authLinkClass}>
          Go to sign in
        </Link>
      }
    >
      <Button
        type="button"
        variant="brand"
        onClick={() => window.location.reload()}
        className="w-full bg-red-600 hover:bg-red-700"
      >
        Try again
      </Button>
    </AuthShell>
  );
}
