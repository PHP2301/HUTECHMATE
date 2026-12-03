import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata = {
  title: "Đặt lại mật khẩu — UniMate",
};

export default function ResetPasswordPage() {
  return <AuthForm mode="reset" />;
}
