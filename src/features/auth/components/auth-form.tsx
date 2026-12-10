"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ErrorSummary, Field, FieldError, FieldHint, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
} from "@/features/auth/actions";

interface AuthFormProps {
  mode: "login" | "register" | "forgot" | "reset";
  nextPath?: string;
  reason?: string;
}

export function AuthForm({ mode, nextPath, reason }: AuthFormProps) {
  const router = useRouter();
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
        router.push(result.data.redirectTo);
        router.refresh();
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
    } finally {
      setIsSubmitting(false);
    }
  }

  const titleMap = {
    login: "Đăng nhập UniMate",
    register: "Tạo tài khoản sinh viên",
    forgot: "Quên mật khẩu",
    reset: "Đặt lại mật khẩu",
  };

  const descMap = {
    login: "Sử dụng email đã đăng ký để truy cập nhóm đồ án và lớp học vượt.",
    register: "Kết nối đồng đội phù hợp kỹ năng và nhu cầu học tập.",
    forgot: "Nhập email tài khoản để nhận liên kết đặt lại mật khẩu.",
    reset: "Nhập mật khẩu mới cho tài khoản UniMate của bạn.",
  };

  return (
    <div className="min-h-screen bg-[#FDF8FA] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-[440px]">
        <div className="mb-6 flex items-center justify-between">
          <BrandMark href="/" />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B5B65] hover:text-[#1F1219] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Trang chủ
          </Link>
        </div>

        <Card className="motion-safe:fade-up">
          <CardHeader>
            <CardTitle className="text-xl">{titleMap[mode]}</CardTitle>
            <CardDescription>{descMap[mode]}</CardDescription>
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

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === "register" ? (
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
                  <FieldLabel required>Email</FieldLabel>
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
                  <FieldLabel required>Mật khẩu</FieldLabel>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={Boolean(fieldErrors.password?.length)}
                    required
                  />
                  {mode === "register" || mode === "reset" ? (
                    <FieldHint>Ít nhất 8 ký tự. Không dùng mật khẩu cổng thông tin nhà trường.</FieldHint>
                  ) : null}
                  <FieldError>{fieldErrors.password?.[0]}</FieldError>
                </Field>
              ) : null}

              {mode === "register" || mode === "reset" ? (
                <Field id="confirmPassword">
                  <FieldLabel required>Xác nhận mật khẩu</FieldLabel>
                  <Input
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

              {mode === "register" ? (
                <div className="space-y-1.5">
                  <div className="flex items-start gap-2.5">
                    <Checkbox
                      id="acceptTerms"
                      checked={acceptTerms}
                      onCheckedChange={(checked) => setAcceptTerms(checked === true)}
                    />
                    <label htmlFor="acceptTerms" className="text-sm leading-snug text-[#6B5B65]">
                      Tôi đồng ý với{" "}
                      <Link href="/terms" className="font-medium text-[#BE185D] hover:underline">
                        Điều khoản sử dụng
                      </Link>{" "}
                      và{" "}
                      <Link href="/privacy" className="font-medium text-[#BE185D] hover:underline">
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

              <Button type="submit" className="w-full" loading={isSubmitting}>
                {mode === "login"
                  ? "Đăng nhập"
                  : mode === "register"
                    ? "Tạo tài khoản"
                    : mode === "forgot"
                      ? "Gửi liên kết khôi phục"
                      : "Cập nhật mật khẩu"}
              </Button>
            </form>

            <div className="border-t border-[#F3DCE6] pt-4 text-center text-sm text-[#6B5B65]">
              {mode === "login" ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
                  <Link href="/forgot-password" className="font-medium text-[#BE185D] hover:underline">
                    Quên mật khẩu?
                  </Link>
                  <span>
                    Chưa có tài khoản?{" "}
                    <Link href="/register" className="font-medium text-[#BE185D] hover:underline">
                      Đăng ký
                    </Link>
                  </span>
                </div>
              ) : mode === "register" ? (
                <span>
                  Đã có tài khoản?{" "}
                  <Link href="/login" className="font-medium text-[#BE185D] hover:underline">
                    Đăng nhập
                  </Link>
                </span>
              ) : (
                <Link href="/login" className="font-medium text-[#BE185D] hover:underline">
                  Quay lại trang đăng nhập
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
