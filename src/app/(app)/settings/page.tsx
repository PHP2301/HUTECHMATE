import Link from "next/link";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireAuthPage } from "@/lib/auth/guards";
import { getMyFullProfile } from "@/features/profile/queries";
import { AccountDeletionCard } from "@/features/profile/components/account-deletion-card";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Cài đặt tài khoản — UniMate",
};

export default async function SettingsPage() {
  const user = await requireAuthPage("/login");
  const fullProfile = await getMyFullProfile(user.userId);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Cài đặt tài khoản"
        description="Quản lý bảo mật, quyền riêng tư và tài khoản UniMate."
      />

      <Card>
        <CardHeader>
          <CardTitle>Bảo mật & Quyền riêng tư</CardTitle>
          <CardDescription>
            Vai trò tài khoản hiện tại:{" "}
            <span className="font-medium text-[#0F172A]">
              {user.role === "admin" ? "Quản trị viên" : "Sinh viên"}
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link href="/reset-password">Đổi mật khẩu</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/privacy">Chính sách quyền riêng tư</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/terms">Điều khoản sử dụng</Link>
          </Button>
        </CardContent>
      </Card>

      <AccountDeletionCard
        email={fullProfile.privateInfo?.email ?? user.email}
        deletionRequestedAt={fullProfile.privateInfo?.deletionRequestedAt ?? null}
      />
    </PageTransition>
  );
}
