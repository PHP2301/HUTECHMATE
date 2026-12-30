import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(255).refine(
    (value) => value === "admin" || value === "user" || z.email().safeParse(value).success,
    "Email hoặc tên đăng nhập không hợp lệ.",
  ),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự.").max(128),
});

export const registerSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Tên hiển thị phải có ít nhất 2 ký tự.")
      .max(80, "Tên hiển thị tối đa 80 ký tự."),
    email: z.string().trim().email("Email không hợp lệ.").max(255),
    password: z
      .string()
      .min(8, "Mật khẩu phải có ít nhất 8 ký tự.")
      .max(128, "Mật khẩu tối đa 128 ký tự."),
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      error: "Bạn cần đồng ý với điều khoản sử dụng và chính sách quyền riêng tư.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ.").max(255),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Mật khẩu mới phải có ít nhất 8 ký tự.")
      .max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export function isAllowedStudentEmail(email: string, allowedDomainsRaw?: string): boolean {
  const configured = (allowedDomainsRaw ?? process.env.ALLOWED_STUDENT_EMAIL_DOMAINS ?? "").trim();
  if (!configured) {
    return true;
  }
  const domains = configured
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  if (domains.length === 0) {
    return true;
  }
  const emailDomain = email.trim().toLowerCase().split("@")[1] ?? "";
  return domains.some((domain) => emailDomain === domain || emailDomain.endsWith(`.${domain}`));
}
