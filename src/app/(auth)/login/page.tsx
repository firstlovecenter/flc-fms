"use client";

import Link from "next/link";
import { Suspense, useActionState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import { loginAnyAccount } from "@/actions/auth.actions";
import AuthShell, { AuthError, authLinkClass } from "@/components/layout/AuthShell";
import { AuthField, PasswordField } from "@/components/layout/AuthField";
import AuthSubmit from "@/components/layout/AuthSubmit";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to First Love Center"
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/patron/register" className={authLinkClass}>
            Sign up
          </Link>
        </>
      }
    >
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}

function LoginForm() {
  const router = useRouter();
  const from = useSearchParams().get("from");
  const [state, action] = useActionState(
    async (_: unknown, formData: FormData) => loginAnyAccount(formData),
    null
  );

  useEffect(() => {
    if (state && "success" in state && state.success) {
      const home = "redirectTo" in state && state.redirectTo ? state.redirectTo : "/dashboard";
      router.push(safeRedirectPath(from) ?? home);
    }
  }, [state, from, router]);

  return (
    <form action={action} className="space-y-4">
      <AuthError>{state && "error" in state ? (state.error as string) : null}</AuthError>
      <AuthField
        label="Email"
        icon={Mail}
        name="email"
        type="email"
        placeholder="you@example.com"
        autoComplete="email"
      />
      <PasswordField
        label="Password"
        name="password"
        placeholder="••••••••"
        autoComplete="current-password"
        aside={
          <Link href="/forgot-password" className="text-sm text-red-600 hover:underline">
            Forgot password?
          </Link>
        }
      />
      <AuthSubmit pendingLabel="Signing in…">Sign in</AuthSubmit>
    </form>
  );
}
