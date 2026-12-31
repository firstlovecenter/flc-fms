"use client";

import { useState, useEffect, useCallback } from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

async function getOrRegisterServiceWorker() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  return navigator.serviceWorker.register("/sw.js");
}

function getValidatedVapidKey() {
  const key = process.env.NEXT_PUBLIC_VAPID_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) return null;

  try {
    // Web Push public keys are uncompressed P-256 points (65 bytes).
    const decoded = urlBase64ToUint8Array(key);
    if (decoded.length !== 65) return null;
    return key;
  } catch {
    return null;
  }
}

/**
 * Turns this device's notifications on or off. Shows nothing where the browser
 * cannot receive them or the server has no push key.
 */
export default function PushNotificationToggle({ className }: { className?: string } = {}) {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [vapidKey, setVapidKey] = useState<string | null>(() => getValidatedVapidKey());

  useEffect(() => {
    if (vapidKey) return;

    let cancelled = false;

    fetch("/api/push/public-key")
      .then((res) => {
        if (!res.ok) return null;
        return res.json() as Promise<{ key?: string }>;
      })
      .then((data) => {
        if (cancelled || !data?.key) return;

        try {
          const decoded = urlBase64ToUint8Array(data.key);
          if (decoded.length === 65) {
            setVapidKey(data.key);
          }
        } catch {
          // Ignore invalid server response.
        }
      })
      .catch(() => {
        // Ignore; toggle remains hidden when key is unavailable.
      });

    return () => {
      cancelled = true;
    };
  }, [vapidKey]);

  const checkSubscription = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPermission("unsupported");
      return;
    }
    setPermission(Notification.permission);

    try {
      const reg = await getOrRegisterServiceWorker();
      const sub = await reg.pushManager.getSubscription();
      setSubscribed(!!sub);
    } catch (error) {
      console.error("Failed to check push subscription", error);
    }
  }, []);

  useEffect(() => {
    checkSubscription();
  }, [checkSubscription]);

  async function handleToggle() {
    if (!vapidKey) return;
    setLoading(true);

    try {
      if (subscribed) {
        // Unsubscribe
        const reg = await getOrRegisterServiceWorker();
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          const res = await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          if (!res.ok) {
            throw new Error(`Failed to unsubscribe: ${res.status}`);
          }
          await sub.unsubscribe();
        }
        setSubscribed(false);
      } else {
        // Subscribe
        const perm = await Notification.requestPermission();
        setPermission(perm);
        if (perm !== "granted") {
          setLoading(false);
          return;
        }

        const reg = await getOrRegisterServiceWorker();
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey) as BufferSource,
        });

        const json = sub.toJSON();
        const res = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: json.endpoint,
            keys: json.keys,
          }),
        });
        if (!res.ok) {
          await sub.unsubscribe();
          throw new Error(`Failed to persist subscription: ${res.status}`);
        }
        setSubscribed(true);
      }
    } catch (error) {
      console.error("Push subscription toggle failed", error);
    } finally {
      setLoading(false);
    }
  }

  // Don't render if push isn't supported or VAPID key isn't set
  if (permission === "unsupported" || !vapidKey) return null;

  const blocked = permission === "denied";
  const Icon = loading ? Loader2 : subscribed && !blocked ? Bell : BellOff;
  const hint = blocked
    ? "Notifications are blocked. Allow them in your browser settings."
    : subscribed
      ? "Turn off notifications on this device"
      : "Turn on notifications on this device";

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={loading || blocked}
      aria-pressed={subscribed && !blocked}
      title={hint}
      className={cn(
        "inline-flex min-h-6 items-center gap-2 text-sm underline disabled:cursor-not-allowed disabled:opacity-60",
        className
      )}
    >
      <Icon aria-hidden className={cn("size-4", loading && "animate-spin")} />
      Notifications
    </button>
  );
}
