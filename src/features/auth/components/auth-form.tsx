"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Mail, UserRoundPlus } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ErrorSummary, Field, FieldError, FieldHint, FieldLabel } from "@/components/ui/field";
import { Input, type InputProps } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
} from "@/features/auth/actions";

function PasswordInput(props: InputProps) {
  const [visible, setVisible] = useState(false);
  const label = props.id === "confirmPassword" ? "mật khẩu xác nhận" : "mật khẩu";
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-12" />
      <button
        type="button"
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-text-secondary hover:text-primary"
        aria-label={(visible ? "Ẩn " : "Hiện ") + label}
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
}

export function AuthForm({ mode, nextPath, reason }: AuthFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [isRedirecting, startRedirect] = useTransition();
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
    reason === "unconfigured"
      ? "Môi trường chưa cấu hình biến kết nối Supabase (.env.local). Các trang công khai vẫn xem được bình thường."
      : reason === "suspended"
        ? "Tài khoản của bạn hiện đang tạm khóa hoặc chờ xử lý."
        : reason === "auth_callback_failed"
          ? "Liên kết xác thực không hợp lệ hoặc đã hết hạn. Vui lòng thử lại."
          : null;

  const summaryErrors = [
    ...(formError ? [{ message: formError }] : []),
    ...Object.entries(fieldErrors).flatMap(([field, msgs]) =>
      msgs.map((message) => ({ field, message })),
    ),
  ];

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || isRedirecting) return;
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
        toast({ title: "Đăng nhập thành công", variant: "success" });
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
          router.refresh();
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
      router.push(result.data.redirectTo);
      router.refresh();
    } catch {
      setFormError("Chưa kết nối được. Kiểm tra mạng rồi thử lại.");
      setFocusTrigger((n) => n + 1);
    } finally {
      setIsSubmitting(false);
    }
  }

  const titleMap = {
    login: "Đăng nhập UniMate",
    register: "Đăng ký",
    forgot: "Quên mật khẩu",
    reset: "Đặt lại mật khẩu",
  };
  const isRegister = mode === "register";
  const HeaderIcon = isRegister ? UserRoundPlus : mode === "forgot" ? Mail : KeyRound;

  return (
    <main className="min-h-screen bg-bg">
      <header className="bg-campus px-4 pt-4 pb-14 text-white sm:px-6 sm:pb-20">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="rounded-lg bg-surface px-2 text-text-primary">
            <BrandMark href="/" />
          </div>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded px-1 text-sm font-medium text-campus-muted hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Trang chủ
          </Link>
        </div>
      </header>
      <div className="relative mx-auto -mt-9 max-w-md px-4 pb-8 sm:-mt-12">
        <Card className="shadow-sm sm:p-3">
          <CardHeader className={cn(mode !== "login" && "flex-row items-center gap-3 pb-4")}>
            {mode !== "login" && (
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-container text-primary">
                <HeaderIcon className="size-5" aria-hidden="true" />
              </span>
            )}
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-text-primary">{titleMap[mode]}</h1>
              {mode === "forgot" && (
                <p className="text-sm text-text-secondary">Nhận liên kết đặt lại qua email.</p>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {reasonBanner ? (
              <div
                role="status"
                className="rounded-lg border border-[#F59E0B]/40 bg-[#FFFBEB] px-3.5 py-2.5 text-sm text-[#92400E]"
              >
                {reasonBanner}
              </div>
            ) : null}

            {successMessage ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-[#15803D]/30 bg-[#F0FDF4] px-3.5 py-3 text-sm text-[#15803D]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{successMessage}</span>
              </div>
            ) : null}

            <ErrorSummary errors={summaryErrors} focusTrigger={focusTrigger} />

            <form
              onSubmit={handleSubmit}
              className="space-y-3"
              noValidate
            >
              {isRegister ? (
                <Field id="displayName">
                  <FieldLabel required>Tên hiển thị</FieldLabel>
                  <Input
                    id="displayName"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    placeholder="Ví dụ: Nguyễn Minh Anh"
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
                  <FieldLabel required>{isRegister ? "Email sinh viên" : "Email"}</FieldLabel>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="sinhvien@example.edu.vn"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={Boolean(fieldErrors.email?.length)}
                    required
                  />
                  <FieldError>{fieldErrors.email?.[0]}</FieldError>
                </Field>
              ) : null}

              {mode !== "forgot" ? (
                <Field id="password">
                  <FieldLabel required>{mode === "reset" ? "Mật khẩu mới" : "Mật khẩu"}</FieldLabel>
                  <PasswordInput
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={Boolean(fieldErrors.password?.length)}
                    required
                  />
                  {isRegister || mode === "reset" ? (
                    <FieldHint>Từ 8 ký tự. Dùng mật khẩu riêng cho UniMate.</FieldHint>
                  ) : null}
                  <FieldError>{fieldErrors.password?.[0]}</FieldError>
                </Field>
              ) : null}

              {mode === "register" || mode === "reset" ? (
                <Field id="confirmPassword">
                  <FieldLabel required>Xác nhận mật khẩu</FieldLabel>
                  <PasswordInput
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    error={Boolean(fieldErrors.confirmPassword?.length)}
                    required
                  />
                  <FieldError>{fieldErrors.confirmPassword?.[0]}</FieldError>
                </Field>
              ) : null}

              {isRegister ? (
                <div className="space-y-1.5 rounded-lg bg-surface-subtle p-3">
                  <div className="flex items-start gap-2.5">
                    <Checkbox
                      id="acceptTerms"
                      checked={acceptTerms}
                      onCheckedChange={(checked) => setAcceptTerms(checked === true)}
                    />
                    <label htmlFor="acceptTerms" className="text-sm leading-snug text-text-secondary">
                      Tôi đồng ý với{" "}
                      <Link href="/terms" className="font-medium text-primary hover:underline">
                        Điều khoản sử dụng
                      </Link>{" "}
                      và{" "}
                      <Link href="/privacy" className="font-medium text-primary hover:underline">
                        Chính sách quyền riêng tư
                      </Link>
                      .
                    </label>
                  </div>
                  {fieldErrors.acceptTerms?.[0] ? (
                    <p className="text-xs text-[#DC2626]">{fieldErrors.acceptTerms[0]}</p>
                  ) : null}
                </div>
              ) : null}

              <Button type="submit" className="w-full" loading={isSubmitting || isRedirecting}>
                {mode === "login"
                  ? isRedirecting
                    ? "Đang chuyển trang…"
                    : isSubmitting ? "Đang đăng nhập…" : "Đăng nhập"
                  : mode === "register"
                    ? "Tạo tài khoản"
                    : mode === "forgot"
                      ? "Gửi liên kết"
                      : "Cập nhật mật khẩu"}
              </Button>
            </form>

            <div className="border-t border-border pt-4 text-center text-sm text-text-secondary">
              {mode === "login" ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
                  <Link href="/forgot-password" className="font-medium text-primary hover:underline">
                    Quên mật khẩu?
                  </Link>
                  <span>
                    Chưa có tài khoản?{" "}
                    <Link href="/register" className="font-medium text-primary hover:underline">
                      Đăng ký
                    </Link>
                  </span>
                </div>
              ) : isRegister ? (
                <span>
                  Đã có tài khoản?{" "}
                  <Link href="/login" className="font-medium text-primary hover:underline">
                    Đăng nhập
                  </Link>
                </span>
              ) : (
                <Link href="/login" className="inline-flex min-h-10 items-center gap-1.5 rounded font-medium text-primary hover:underline">
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Quay lại trang đăng nhập
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
