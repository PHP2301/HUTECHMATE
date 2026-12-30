"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";
import { PreferenceControls } from "@/components/shared/preference-controls";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, GraduationCap, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ErrorSummary, Field, FieldError, FieldHint, FieldLabel } from "@/components/ui/field";
import { Input, type InputProps } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { sanitizeRedirectPath } from "@/lib/security/sanitize";
import { usePreferences } from "@/lib/preferences/context";
import { getMessages } from "@/lib/preferences/dictionary";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
} from "@/features/auth/actions";

function GoogleMark() {
  return (
    <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function PasswordInput({
  showLabel,
  hideLabel,
  ...props
}: InputProps & { showLabel: string; hideLabel: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-12" />
      <button
        type="button"
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-text-secondary hover:text-primary"
        aria-label={visible ? hideLabel : showLabel}
        aria-controls={props.id}
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  );
}

interface AuthFormProps {
  mode: "login" | "register" | "forgot" | "reset";
  nextPath?: string;
  reason?: string;
  initialMethod?: "chooser" | "email";
}

export function AuthForm({ mode, nextPath, reason, initialMethod }: AuthFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { locale } = usePreferences();
  const t = getMessages(locale);
  const [isRedirecting, startRedirect] = useTransition();
  const supportsChooser = mode === "login" || mode === "register";
  const [authStep, setAuthStep] = useState<"chooser" | "email">(
    supportsChooser ? (initialMethod ?? "chooser") : "email",
  );
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const reasonBanner =
    reason === "expired" ? t.auth.expired : reason === "unconfigured"
      ? t.auth.reasons.unconfigured
      : reason === "suspended"
        ? t.auth.reasons.suspended
        : reason === "auth_callback_failed"
          ? t.auth.reasons.auth_callback_failed
          : reason === "oauth_cancelled"
            ? t.auth.reasons.oauth_cancelled
            : reason === "domain_not_allowed"
              ? t.auth.reasons.domain_not_allowed
              : null;

  const summaryErrors = [
    ...(formError ? [{ message: formError }] : []),
    ...Object.entries(fieldErrors).flatMap(([field, msgs]) =>
      msgs.map((message) => ({ field, message })),
    ),
  ];

  function switchStep(step: "chooser" | "email") {
    setFormError(null);
    setFieldErrors({});
    setSuccessMessage(null);
    setAuthStep(step);
  }

  async function handleGoogleAuth() {
    if (isGoogleLoading || isSubmitting || isRedirecting) return;
    setIsGoogleLoading(true);
    setFormError(null);
    setFieldErrors({});
    setSuccessMessage(null);

    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setFormError(t.auth.errorGoogleConfig);
        setFocusTrigger((n) => n + 1);
        setIsGoogleLoading(false);
        return;
      }

      const callbackUrl = new URL("/auth/callback", window.location.origin);
      const targetNext =
        mode === "register" ? "/onboarding" : sanitizeRedirectPath(nextPath, "/dashboard");
      callbackUrl.searchParams.set("next", targetNext);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        setFormError(t.auth.errorGoogleConnect);
        setFocusTrigger((n) => n + 1);
        setIsGoogleLoading(false);
      }
    } catch {
      setFormError(t.auth.errorGoogleNetwork);
      setFocusTrigger((n) => n + 1);
      setIsGoogleLoading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || isRedirecting || isGoogleLoading) return;
    setIsSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);

    try {
      if (mode === "login") {
        const result = await loginAction({ email, password }, nextPath);
        if (!result.ok) {
          setFormError(result.error.message);
          setFieldErrors(result.error.fieldErrors ?? {});
          setFocusTrigger((n) => n + 1);
          return;
        }
        toast({ title: t.auth.toastLoginSuccess, variant: "success" });
        startRedirect(() => router.replace(result.data.redirectTo));
        return;
      }

      if (mode === "register") {
        const result = await registerAction({
          displayName,
          email,
          password,
          confirmPassword,
          acceptTerms,
        });
        if (!result.ok) {
          setFormError(result.error.message);
          setFieldErrors(result.error.fieldErrors ?? {});
          setFocusTrigger((n) => n + 1);
          return;
        }
        if (result.data.requiresEmailVerification) {
          setPassword("");
          setConfirmPassword("");
          setSuccessMessage(result.data.message);
        } else {
          router.push("/onboarding");
        }
        return;
      }

      if (mode === "forgot") {
        const result = await forgotPasswordAction({ email });
        if (!result.ok) {
          setFormError(result.error.message);
          setFieldErrors(result.error.fieldErrors ?? {});
          setFocusTrigger((n) => n + 1);
          return;
        }
        setSuccessMessage(result.data.message);
        return;
      }

      const result = await resetPasswordAction({ password, confirmPassword });
      if (!result.ok) {
        setFormError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        setFocusTrigger((n) => n + 1);
        return;
      }
      toast({ title: t.auth.resetDone, variant: "success" });
      startRedirect(() => router.replace(result.data.redirectTo));
    } catch {
      setFormError(t.auth.errorNetwork);
      setFocusTrigger((n) => n + 1);
    } finally {
      setIsSubmitting(false);
    }
  }

  const isRegister = mode === "register";
  const showChooser = supportsChooser && authStep === "chooser";
  const terms = (
    <div className="flex items-start gap-2.5">
      <Checkbox id="acceptTerms" checked={acceptTerms} onCheckedChange={(checked) => setAcceptTerms(checked === true)} />
      <label htmlFor="acceptTerms" className="text-sm leading-snug text-text-secondary">
        {t.auth.acceptTermsPrefix}
        <Link href="/terms" className="font-medium text-primary hover:underline">{t.common.termsOfUse}</Link>
        {t.auth.legalAnd}
        <Link href="/privacy" className="font-medium text-primary hover:underline">{t.common.privacyPolicy}</Link>.
      </label>
    </div>
  );

  const titleMap = {
    login: showChooser ? (
      <>
        {t.auth.welcomePrefix}
        <strong className="font-bold">UniMate</strong>
      </>
    ) : (
      <>
        {t.auth.loginPrefix}
        <strong className="font-bold">UniMate</strong>
      </>
    ),
    register: showChooser ? (
      <>
        {t.auth.joinPrefix}
        <strong className="font-bold">UniMate</strong>
      </>
    ) : (
      t.auth.registerTitle
    ),
    forgot: t.auth.forgotTitle,
    reset: t.auth.resetTitle,
  };

  return (
    <main className="min-h-screen bg-bg">
      <header className="flex h-16 items-center justify-between gap-2 px-4 sm:px-7">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm text-text-secondary hover:text-primary">
          <ArrowLeft size={16} aria-hidden /> {t.common.back}
        </Link>
        <div className="flex items-center gap-2.5 sm:gap-3">
          <PreferenceControls compact />
          <BrandMark className="max-sm:[&>span]:hidden" />
        </div>
      </header>
      <div className="mx-auto flex min-h-[calc(100svh-8rem)] max-w-[468px] flex-col justify-center px-4 py-6">
        <p className="mb-2.5 text-center text-3xl font-bold tracking-[-.05em] text-primary">UniMate</p>
        <div className="mb-6 text-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-text-primary">{titleMap[mode]}</h1>
            {showChooser ? (
              <p className="mt-1.5 text-sm text-text-secondary">{t.auth.chooseAccountType}</p>
            ) : mode === "forgot" ? (
              <p className="mt-1 text-sm text-text-secondary">{t.auth.forgotSubtitle}</p>
            ) : null}
          </div>
        </div>

        {showChooser ? (
          <>
            <Card className="rounded-2xl border-border bg-surface shadow-xl">
              <CardContent className="space-y-3.5 p-5 sm:p-6">
                {reasonBanner ? (
                  <div
                    role="status"
                    className="rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-sm text-warning"
                  >
                    {reasonBanner}
                  </div>
                ) : null}

                <ErrorSummary errors={summaryErrors} focusTrigger={focusTrigger} />

                <div className="rounded-xl border border-border bg-bg/75 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-[15px] font-semibold leading-snug text-text-primary">
                        {t.auth.studentTitle}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                        {t.auth.studentDesc}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center rounded-full border border-border-strong/70 bg-surface-subtle/80 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-text-secondary">
                      STUDENT
                    </span>
                  </div>

                  <button
                    type="button"
                    data-testid="auth-google-button"
                    onClick={handleGoogleAuth}
                    disabled={isGoogleLoading}
                    className="mt-4 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-border-strong/80 bg-surface-subtle/60 px-4 py-2.5 text-sm font-semibold text-text-primary transition-colors hover:border-primary/65 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isGoogleLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                    ) : (
                      <GoogleMark />
                    )}
                    <span>
                      {isGoogleLoading
                        ? t.auth.googleConnecting
                        : isRegister
                          ? t.auth.googleRegisterBtn
                          : t.auth.googleLoginBtn}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="auth-email-option"
                  onClick={() => switchStep("email")}
                  disabled={isGoogleLoading}
                  className="group flex min-h-[72px] w-full cursor-pointer items-center justify-between gap-3.5 rounded-xl border border-border bg-bg/75 p-4 text-left transition-colors hover:border-primary/55 hover:bg-surface-subtle/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border bg-surface-subtle text-text-primary transition-colors group-hover:border-primary/45 group-hover:text-primary">
                      <GraduationCap size={19} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[15px] font-semibold leading-snug text-text-primary">
                        {t.auth.facultyTitle}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-text-secondary">
                        {isRegister ? t.auth.facultyRegisterDesc : t.auth.facultyLoginDesc}
                      </span>
                    </div>
                  </div>
                  <ArrowRight
                    size={17}
                    aria-hidden="true"
                    className="shrink-0 text-text-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </button>
              </CardContent>
            </Card>

            {!isRegister && <p className="mt-5 text-center text-xs leading-relaxed text-text-secondary">
              {t.auth.legalPrefix}
              <Link href="/terms" className="text-text-primary underline-offset-4 hover:text-primary hover:underline">
                {t.common.termsOfUse}
              </Link>
              {t.auth.legalAnd}
              <Link href="/privacy" className="text-text-primary underline-offset-4 hover:text-primary hover:underline">
                {t.common.privacyPolicy}
              </Link>
              .
            </p>}

            <p className="mt-3 text-center text-sm text-text-secondary">
              {isRegister ? (
                <>
                  {t.auth.hasAccount}{" "}
                  <Link href="/login" className="font-medium text-primary hover:underline">
                    {t.common.signIn}
                  </Link>
                </>
              ) : (
                <>
                  {t.auth.noAccount}{" "}
                  <Link href="/register" className="font-medium text-primary hover:underline">
                    {t.common.signUp}
                  </Link>
                </>
              )}
            </p>
          </>
        ) : (
          <Card className="rounded-xl border-border shadow-lg sm:p-3">
            <CardContent className="space-y-4 pt-5">
              {supportsChooser ? (
                <button
                  type="button"
                  onClick={() => switchStep("chooser")}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md text-xs font-medium text-text-secondary transition-colors hover:text-primary"
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  {t.auth.backToChooser}
                </button>
              ) : null}

              {reasonBanner && !successMessage ? (
                <div
                  role="status"
                  className="rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-sm text-warning"
                >
                  {reasonBanner}
                </div>
              ) : null}

              {successMessage ? (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-lg border border-success/30 bg-success/10 px-3.5 py-3 text-sm text-success"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{successMessage}</span>
                </div>
              ) : null}

              <ErrorSummary errors={summaryErrors} focusTrigger={focusTrigger} />

              <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                {isRegister ? (
                  <Field id="displayName">
                    <FieldLabel required>{t.auth.displayNameLabel}</FieldLabel>
                    <Input
                      id="displayName"
                      name="displayName"
                      type="text"
                      autoComplete="name"
                      placeholder={t.auth.displayNamePlaceholder}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      error={Boolean(fieldErrors.displayName?.length)}
                      required
                    />
                    <FieldError>{fieldErrors.displayName?.[0]}</FieldError>
                  </Field>
                ) : null}

                {mode !== "reset" ? (
                  <Field id="email">
                    <FieldLabel required>
                      {isRegister
                        ? t.auth.emailRegisterLabel
                        : mode === "login"
                          ? t.auth.emailLoginLabel
                          : t.auth.emailLabel}
                    </FieldLabel>
                    <Input
                      id="email"
                      name="email"
                      type={mode === "login" ? "text" : "email"}
                      autoComplete={mode === "login" ? "username" : "email"}
                      autoCapitalize="none"
                      placeholder="sinhvien@example.edu.vn"
                      value={email}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setSuccessMessage(null);
                        setFormError(null);
                      }}
                      error={Boolean(fieldErrors.email?.length)}
                      required
                    />
                    <FieldError>{fieldErrors.email?.[0]}</FieldError>
                  </Field>
                ) : null}

                {mode !== "forgot" ? (
                  <Field id="password">
                    <FieldLabel required>
                      {mode === "reset" ? t.auth.newPasswordLabel : t.auth.passwordLabel}
                    </FieldLabel>
                    <PasswordInput
                      id="password"
                      name="password"
                      type="password"
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      error={Boolean(fieldErrors.password?.length)}
                      showLabel={t.auth.showPassword}
                      hideLabel={t.auth.hidePassword}
                      required
                    />
                    {isRegister || mode === "reset" ? (
                      <FieldHint>
                        {t.auth.passwordHintBefore}
                        <strong>UniMate</strong>
                        {t.auth.passwordHintAfter}
                      </FieldHint>
                    ) : null}
                    <FieldError>{fieldErrors.password?.[0]}</FieldError>
                  </Field>
                ) : null}

                {isRegister || mode === "reset" ? (
                  <Field id="confirmPassword">
                    <FieldLabel required>{t.auth.confirmPasswordLabel}</FieldLabel>
                    <PasswordInput
                      id="confirmPassword"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      error={Boolean(fieldErrors.confirmPassword?.length)}
                      showLabel={t.auth.showConfirmPassword}
                      hideLabel={t.auth.hideConfirmPassword}
                      required
                    />
                    <FieldError>{fieldErrors.confirmPassword?.[0]}</FieldError>
                  </Field>
                ) : null}

                {isRegister ? (
                  <div className="space-y-1.5 rounded-lg bg-surface-subtle p-3">
                    {terms}
                    {fieldErrors.acceptTerms?.[0] ? (
                      <p className="text-xs text-error">{fieldErrors.acceptTerms[0]}</p>
                    ) : null}
                  </div>
                ) : null}

                <Button type="submit" className="w-full rounded-lg" loading={isSubmitting || isRedirecting}>
                  {mode === "login"
                    ? isRedirecting
                      ? t.auth.submitRedirecting
                      : isSubmitting
                        ? t.auth.submitLoggingIn
                        : t.auth.submitLogin
                    : mode === "register"
                      ? t.auth.submitRegister
                      : mode === "forgot"
                        ? t.auth.submitForgot
                        : t.auth.submitReset}
                </Button>
              </form>

              <div className="border-t border-border pt-4 text-center text-sm text-text-secondary">
                {mode === "login" ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
                    <Link href="/forgot-password" className="font-medium text-primary hover:underline">
                      {t.auth.forgotLink}
                    </Link>
                    <span>
                      {t.auth.noAccount}{" "}
                      <Link href="/register" className="font-medium text-primary hover:underline">
                        {t.common.signUp}
                      </Link>
                    </span>
                  </div>
                ) : isRegister ? (
                  <span>
                    {t.auth.hasAccount}{" "}
                    <Link href="/login" className="font-medium text-primary hover:underline">
                      {t.common.signIn}
                    </Link>
                  </span>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded font-medium text-primary hover:underline"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    {t.auth.backToLogin}
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
