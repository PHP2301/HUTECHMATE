import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getVerifiedUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function AppGroupLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const user = await getVerifiedUser();

  if (user && user.accountStatus !== "active") redirect("/login?reason=suspended");
  return <AppShell user={user}>{children}</AppShell>;
}
