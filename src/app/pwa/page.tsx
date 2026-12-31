"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Wifi, WifiOff } from "lucide-react";
import AuthShell, { authLinkClass } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export default function InstallPage() {
  const [installed, setInstalled] = useState(false);
  const [online, setOnline] = useState(true);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setInstalled(
      window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
    const syncOnline = () => setOnline(window.navigator.onLine);
    const keepPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    window.addEventListener("beforeinstallprompt", keepPrompt);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
      window.removeEventListener("beforeinstallprompt", keepPrompt);
    };
  }, []);

  async function install() {
    if (!installEvent) return;
    // The browser lets a prompt be used once.
    setInstallEvent(null);
    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    setMessage(
      outcome === "accepted"
        ? "The app is being installed."
        : "Not installed. You can install it later from your browser's menu."
    );
  }

  const StatusIcon = online ? Wifi : WifiOff;

  return (
    <AuthShell
      title={installed ? "The app is installed" : "Install the app"}
      description="Open First Love Center from your home screen, and keep recent pages when your connection drops"
      footer={
        <Link href="/login" className={authLinkClass}>
          Go to sign in
        </Link>
      }
    >
      <div className="space-y-4">
        <p
          role="status"
          className={cn(
            "flex items-center gap-2 rounded-lg border p-3 text-sm",
            online
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-950"
          )}
        >
          <StatusIcon className="size-4 shrink-0" aria-hidden />
          {online ? "You are online." : "You are offline. Only pages you opened before will show."}
        </p>
        {installEvent ? (
          <Button type="button" variant="brand" onClick={install} className="w-full bg-red-600 hover:bg-red-700">
            <Download aria-hidden /> Install
          </Button>
        ) : (
          !installed && (
            <p className="text-sm text-neutral-600">
              {message ??
                "Open your browser's menu and choose “Install app” or “Add to Home Screen”."}
            </p>
          )
        )}
      </div>
    </AuthShell>
  );
}
