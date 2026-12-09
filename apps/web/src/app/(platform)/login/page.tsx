"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import type { AuthTokensResponse } from "@vendors/shared-types";
import { useAuthHoneypot } from "@/components/auth-honeypot";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/hooks/use-auth";
import {
  defaultDashboardForRole,
  firstNameFromUser,
  safeReturnTo,
} from "@/lib/auth-redirect";
import { useAuthTransition } from "@/stores/auth-transition";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { TextLink } from "@/components/ui/text-link";
import { AuthDivider, AuthSplitLayout } from "@/components/auth-split";
import { AuthMobileWelcome } from "@/components/auth-mobile-welcome";
import { GoogleContinueButton } from "@/components/google-button";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api";

const GOOGLE_ERRORS: Record<string, string> = {
  google_state: "That Google sign-in link expired. Please try again.",
  google_cancelled: "Google sign-in was cancelled.",
  google_unverified: "Your Google account's email isn't verified. Verify it with Google or sign in with email.",
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, refresh } = useAuth();
  const show = useAuthTransition((s) => s.show);
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(searchParams.get("form") === "1");
  const honeypot = useAuthHoneypot();

  const returnTo =
    safeReturnTo(searchParams.get("returnTo")) ??
    safeReturnTo(searchParams.get("next"));
  const prefillEmail = (searchParams.get("email") ?? "").trim();
  const googleError = GOOGLE_ERRORS[searchParams.get("error") ?? ""] ?? null;

  useEffect(() => {
    if (googleError) toast({ title: "Google sign-in", description: googleError, tone: "danger" });
  }, [googleError, toast]);

  // Already signed in → leave /login for the dashboard (or returnTo).
  useEffect(() => {
    if (authLoading || !user) return;
    const dest = returnTo ?? defaultDashboardForRole(user.role);
    router.replace(dest);
  }, [authLoading, user, returnTo, router]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    show("signing-in");
    const form = new FormData(e.currentTarget);
    try {
      const res = await apiFetch<AuthTokensResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          faxNumber: honeypot.value,
        }),
      });
      await refresh();
      const dest = returnTo ?? defaultDashboardForRole(res.user.role);
      toast({ title: "Signed in", description: "Welcome back.", tone: "success" });
      show("welcome", {
        name: firstNameFromUser(res.user.name, res.user.email),
        nextHref: dest,
      });
    } catch (err) {
      useAuthTransition.getState().clear();
      const message = err instanceof ApiClientError && err.status === 401
        ? "The email or password isn’t correct. Check both and try again."
        : err instanceof Error ? err.message : "We couldn’t sign you in. Please try again.";
      setError(message);
      toast({ title: "Sign-in failed", description: message, tone: "danger" });
      if (err instanceof ApiClientError && (err.body as { code?: string } | null)?.code === "EMAIL_NOT_VERIFIED") {
        const submittedEmail = String(form.get("email") ?? "");
        router.push(`/verify-email?email=${encodeURIComponent(submittedEmail)}&next=${encodeURIComponent(returnTo ?? defaultDashboardForRole(user?.role ?? "buyer"))}`);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
    {!showForm ? (
      <AuthMobileWelcome
        onLogin={() => setShowForm(true)}
        getStartedHref="/signup?start=1"
      />
    ) : null}
    <div className={showForm ? "block" : "hidden lg:block"}>
    <AuthSplitLayout
      title="Log in"
      subtitle="Welcome back. Pick up where you left off."
    >
      <div className="space-y-5">
        {googleError && <p role="alert" className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">{googleError}</p>}
        <GoogleContinueButton returnTo={returnTo} className="h-12 rounded-xl" />
        <AuthDivider />
        <form onSubmit={onSubmit} className="space-y-5">
          <Label>
            <span className="text-sm font-semibold">Email</span>
            <Input
              name="email"
              type="email"
              required
              autoComplete="email"
              className="h-12 rounded-xl text-base"
              placeholder="you@example.com"
              defaultValue={prefillEmail}
            />
          </Label>
          <Label>
            <span className="text-sm font-semibold">Password</span>
            <PasswordInput
              name="password"
              required
              placeholder="Your password"
              autoComplete="current-password"
              className="rounded-xl text-base"
            />
          </Label>
          {honeypot.field}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end text-sm"><TextLink href="/forgot-password">Forgot password?</TextLink></div>
          <Button type="submit" disabled={loading} className="h-12 w-full rounded-xl" size="lg">
            {loading ? "Signing in…" : "Log in"}
          </Button>
        </form>
        <p className="text-center text-sm text-muted-foreground">
          Don’t have an account? <TextLink href="/signup">Sign up</TextLink>
        </p>
      </div>
    </AuthSplitLayout>
    </div>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
