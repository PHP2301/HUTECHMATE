import type { ReactNode } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { requireAdminPage } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function AdminGroupLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const user = await requireAdminPage();

  return <AdminShell user={user}>{children}</AdminShell>;
}
