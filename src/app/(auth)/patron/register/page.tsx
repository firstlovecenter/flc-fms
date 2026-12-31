"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Mail, Phone, User } from "lucide-react";
import { registerPatron } from "@/actions/auth.actions";
import AuthShell, { AuthError, authLinkClass } from "@/components/layout/AuthShell";
import { AuthField, PasswordField } from "@/components/layout/AuthField";
import AuthSubmit from "@/components/layout/AuthSubmit";

export default function PatronRegisterPage() {
  const router = useRouter();
  const [state, action] = useActionState(
    async (_: unknown, formData: FormData) => registerPatron(formData),
    null
  );

  useEffect(() => {
    if (state && "success" in state && state.success) router.push("/patron/dashboard");
  }, [state, router]);

  return (
    <AuthShell
      title="Create your account"
      description="Book venues and follow your requests in one place"
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className={authLinkClass}>
            Sign in
          </Link>
        </>
      }
    >
      <form action={action} className="space-y-4">
        <AuthError>{state && "error" in state ? (state.error as string) : null}</AuthError>
        <AuthField label="Full name" icon={User} name="name" placeholder="Kwame Asante" autoComplete="name" />
        <AuthField
          label="Email"
          icon={Mail}
          name="email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
        />
        <AuthField
          label="Phone number"
          icon={Phone}
          name="phone"
          type="tel"
          placeholder="+233 20 123 4567"
          autoComplete="tel"
        />
        <PasswordField
          label="Password"
          name="password"
          minLength={8}
          placeholder="At least 8 characters"
          autoComplete="new-password"
        />
        <AuthSubmit pendingLabel="Creating account…">Create account</AuthSubmit>
      </form>
    </AuthShell>
  );
}
