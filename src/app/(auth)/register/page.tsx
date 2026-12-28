import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata = {
  title: "Đăng ký — UniMate",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string; method?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthForm
      mode="register"
      nextPath={params.next}
      reason={params.reason}
      initialMethod={params.method === "email" ? "email" : undefined}
    />
  );
}
