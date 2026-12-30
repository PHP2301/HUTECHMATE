"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { deliverRecovery, emailJsConfig } from "./recovery-email";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppBaseUrl, getSupabaseServiceRoleKey } from "@/lib/supabase/env";
import { sanitizePlainText, sanitizeRedirectPath } from "@/lib/security/sanitize";
import { checkMemoryRateLimit } from "@/lib/security/rate-limit";
import { errResult, okResult, type ActionResult } from "@/types/actions";
import {
  forgotPasswordSchema,
  isAllowedStudentEmail,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./schemas";

function zodFieldErrors(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_form";
    map[key] = [...(map[key] ?? []), issue.message];
  }
  return map;
}

export async function loginAction(
  rawInput: unknown,
  nextPath?: string,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Vui lòng kiểm tra lại thông tin đăng nhập.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const adminLogin = parsed.data.email === "admin";
  const studentLogin = parsed.data.email === "user";
  const email = adminLogin ? process.env.UNIMATE_ADMIN_LOGIN_EMAIL?.trim().toLowerCase()
    : studentLogin ? process.env.UNIMATE_USER_LOGIN_EMAIL?.trim().toLowerCase() : parsed.data.email;
  if (!email) return errResult("UNAUTHENTICATED", "Email hoặc mật khẩu không chính xác.");
  if (!checkMemoryRateLimit(`login:${email}`, 60_000, 10)) {
    return errResult("RATE_LIMITED", "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi 1 phút.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult(
      "CONFIGURATION_ERROR",
      "Chưa cấu hình biến môi trường Supabase. Vui lòng thiết lập .env.local để đăng nhập.",
    );
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    const errCode = error?.code ?? "";
    const errMsg = error?.message?.toLowerCase() ?? "";
    if (errCode === "email_not_confirmed" || errMsg.includes("email not confirmed")) {
      return errResult(
        "FORBIDDEN",
        "Email của bạn chưa được xác minh. Vui lòng kiểm tra hộp thư (kể cả mục Spam) và bấm liên kết xác nhận trước khi đăng nhập.",
      );
    }
    return errResult("UNAUTHENTICATED", "Email hoặc mật khẩu không chính xác.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed, account_status")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || profile.account_status !== "active") {
    await supabase.auth.signOut();
    return errResult("FORBIDDEN", "Chưa thể truy cập tài khoản. Kiểm tra trạng thái hồ sơ hoặc liên hệ quản trị viên.");
  }

  if (adminLogin || studentLogin) {
    const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle();
    if (role?.role !== (adminLogin ? "admin" : "student")) {
      await supabase.auth.signOut();
      return errResult("FORBIDDEN", "Tài khoản không đúng vai trò.");
    }
    if (adminLogin) return okResult({ redirectTo: "/admin" });
  }
  const safeNext = sanitizeRedirectPath(nextPath, "/dashboard");
  const redirectTo = profile?.onboarding_completed ? safeNext : "/onboarding";
  return okResult({ redirectTo });
}

export async function registerAction(
  rawInput: unknown,
): Promise<ActionResult<{ requiresEmailVerification: boolean; message: string }>> {
  const parsed = registerSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin đăng ký chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const email = parsed.data.email.toLowerCase();
  if (!isAllowedStudentEmail(email)) {
    return errResult(
      "VALIDATION_ERROR",
      "Email không thuộc tên miền sinh viên được phép.",
      { email: ["Email không thuộc tên miền được phép đăng ký."] },
    );
  }

  if (!checkMemoryRateLimit(`register:${email}`, 300_000, 5)) {
    return errResult("RATE_LIMITED", "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult(
      "CONFIGURATION_ERROR",
      "Chưa cấu hình biến môi trường Supabase. Vui lòng thiết lập .env.local trước khi đăng ký.",
    );
  }

  const displayName = sanitizePlainText(parsed.data.displayName, 80);
  const { data, error } = await supabase.auth.signUp({
    email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${getAppBaseUrl()}/auth/callback?next=/onboarding`,
      data: {
        display_name: displayName,
      },
    },
  });

  if (error) {
    const errCode = error.code ?? "";
    const errMsg = error.message.toLowerCase();
    if (errCode === "over_email_send_rate_limit" || errMsg.includes("rate limit")) {
      return errResult(
        "RATE_LIMITED",
        "Hệ thống gửi email xác minh đang bị giới hạn tạm thời (SMTP mặc định của Supabase). Vui lòng thử lại sau hoặc cấu hình Custom SMTP.",
      );
    }
    return errResult("CONFLICT", "Không thể đăng ký với email này. Email có thể đã tồn tại hoặc không hợp lệ.");
  }

  const hasSession = Boolean(data.session);
  return okResult({
    requiresEmailVerification: !hasSession,
    message: hasSession
      ? "Đăng ký thành công. Đang chuyển đến bước hoàn thiện hồ sơ."
      : "Đăng ký thành công. Vui lòng kiểm tra hộp thư để xác minh email trước khi đăng nhập.",
  });
}

export async function forgotPasswordAction(rawInput: unknown): Promise<ActionResult<{ message: string }>> {
  const parsed = forgotPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Email không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const email = parsed.data.email.toLowerCase();
  if (!checkMemoryRateLimit(`forgot:${email}`, 300_000, 3)) {
    return errResult("RATE_LIMITED", "Bạn đã yêu cầu đặt lại mật khẩu quá nhiều lần. Vui lòng đợi ít phút.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult(
      "CONFIGURATION_ERROR",
      "Chưa cấu hình Supabase để gửi email khôi phục mật khẩu.",
    );
  }

  if (process.env.RECOVERY_PROVIDER?.trim().toLowerCase() === "emailjs") {
    if (!emailJsConfig() || !getSupabaseServiceRoleKey()) {
      return errResult("CONFIGURATION_ERROR", "Dịch vụ khôi phục chưa được cấu hình đầy đủ.");
    }
    after(async () => {
      try {
        await deliverRecovery(email);
      } catch (err) {
        console.warn("Recovery provider unavailable", err instanceof Error ? err.name : "unknown");
      }
    });
  } else {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${getAppBaseUrl()}/auth/callback?next=/reset-password`,
    });
    if (error) console.warn("Supabase recovery unavailable", error.status);
  }

  // Always return neutral confirmation to avoid email enumeration
  return okResult({
    message: "Nếu email tồn tại trong hệ thống, hãy kiểm tra hộp thư và thư rác để tìm liên kết đặt lại mật khẩu.",
  });
}

export async function resetPasswordAction(rawInput: unknown): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = resetPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Mật khẩu mới chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return errResult("UNAUTHENTICATED", "Phiên đặt lại mật khẩu đã hết hạn hoặc không hợp lệ.");
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể cập nhật mật khẩu. Vui lòng thử lại.");
  }

  return okResult({ redirectTo: "/dashboard" });
}

export async function logoutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}
