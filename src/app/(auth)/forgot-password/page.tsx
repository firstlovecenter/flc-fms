"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from "lucide-react";
import AuthShell, { AuthError } from "@/components/layout/AuthShell";
import { AuthField, PasswordField } from "@/components/layout/AuthField";
import AuthSubmit from "@/components/layout/AuthSubmit";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

type Step = "email" | "reset" | "done";

/** Posts to one of our own endpoints and returns what went wrong, if anything did. */
async function post(url: string, body: Record<string, string>, fallback: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return null;
    const data: { error?: string } = await res.json().catch(() => ({}));
    return data.error ?? fallback;
  } catch {
    return "We couldn't reach the server. Check your internet connection and try again.";
  }
}

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(request: () => Promise<string | null>, next: Step) {
    setError(null);
    setLoading(true);
    const problem = await request();
    setLoading(false);
    if (problem) setError(problem);
    else setStep(next);
  }

  function requestCode(event: React.FormEvent) {
    event.preventDefault();
    void run(
      () =>
        post(
          "/api/auth/forgot-password",
          { email },
          "We couldn't send a reset code. Confirm the email address and try again."
        ),
      "reset"
    );
  }

  function resetPassword(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    void run(
      () =>
        post(
          "/api/auth/reset-password",
          { email, otp, password },
          "We couldn't reset the password. Check the code and password, then try again."
        ),
      "done"
    );
  }

  if (step === "done") {
    return (
      <AuthShell title="Password changed" description="You can now sign in with your new password.">
        <CheckCircle2 className="mx-auto mb-6 size-12 text-emerald-600" aria-hidden />
        <Link
          href="/login"
          className={cn(buttonVariants({ variant: "brand" }), "w-full bg-red-600 hover:bg-red-700")}
        >
          Sign in
        </Link>
      </AuthShell>
    );
  }

  const backToLogin = (
    <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }), "w-full")}>
      <ArrowLeft aria-hidden /> Back to sign in
    </Link>
  );

  if (step === "email") {
    return (
      <AuthShell
        title="Reset your password"
        description="Enter your email address and we will send you a code"
        footer={backToLogin}
      >
        <form onSubmit={requestCode} className="space-y-4">
          <AuthError>{error}</AuthError>
          <AuthField
            label="Email"
            icon={Mail}
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <AuthSubmit pending={loading} pendingLabel="Sending…">
            Send reset code
          </AuthSubmit>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new password"
      description="Enter the code we sent to your email, then your new password"
      footer={backToLogin}
    >
      <form onSubmit={resetPassword} className="space-y-4">
        <AuthError>{error}</AuthError>
        <AuthField
          label="Reset code"
          icon={KeyRound}
          placeholder="123456"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={6}
          className="tracking-[0.3em]"
          value={otp}
          onChange={(event) => setOtp(event.target.value)}
        />
        <PasswordField
          label="New password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          minLength={8}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
        <AuthSubmit pending={loading} pendingLabel="Saving…">
          Save new password
        </AuthSubmit>
        <Button
          type="button"
          variant="link"
          className="w-full"
          onClick={() => {
            setStep("email");
            setError(null);
          }}
        >
          Ask for a new code
        </Button>
      </form>
    </AuthShell>
  );
}
