import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata = {
  title: "Đăng nhập — UniMate",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string; method?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthForm
      mode="login"
      nextPath={params.next}
      reason={params.reason}
      initialMethod={params.method === "email" ? "email" : undefined}
    />
  );
}
