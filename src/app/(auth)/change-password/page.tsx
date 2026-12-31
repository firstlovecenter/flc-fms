"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AuthShell, { AuthError } from "@/components/layout/AuthShell";
import { PasswordField } from "@/components/layout/AuthField";
import AuthSubmit from "@/components/layout/AuthSubmit";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const current = String(form.get("current"));
    const next = String(form.get("new"));

    if (next !== form.get("confirm")) {
      setError("The two passwords do not match.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current, next }),
      });
      const data: { error?: string } = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        setError(data.error ?? "We couldn't change your password. Please try again.");
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("We couldn't reach the server. Check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Set your password"
      description="Your account was created with a temporary password. Choose your own to continue."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthError>{error}</AuthError>
        <PasswordField label="Temporary password" name="current" autoComplete="current-password" />
        <PasswordField
          label="New password"
          name="new"
          minLength={8}
          placeholder="At least 8 characters"
          autoComplete="new-password"
        />
        <PasswordField label="Confirm new password" name="confirm" minLength={8} autoComplete="new-password" />
        <AuthSubmit pending={loading} pendingLabel="Saving…">
          Save password
        </AuthSubmit>
      </form>
    </AuthShell>
  );
}
