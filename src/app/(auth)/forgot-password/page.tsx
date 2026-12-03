import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata = {
  title: "Quên mật khẩu — UniMate",
};

export default function ForgotPasswordPage() {
  return <AuthForm mode="forgot" />;
}
