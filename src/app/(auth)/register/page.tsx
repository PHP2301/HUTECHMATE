import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata = {
  title: "Đăng ký — UniMate",
};

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
