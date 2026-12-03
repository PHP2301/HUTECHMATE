import { requireAuthPage } from "@/lib/auth/guards";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { NotificationsCenter } from "@/features/notifications/components/notifications-center";
import { listMyNotifications } from "@/features/notifications/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Thông báo — UniMate",
};

export default async function NotificationsPage() {
  const user = await requireAuthPage("/login");
  const initialItems = await listMyNotifications(user.userId, 50);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Thông báo"
        description="Cập nhật realtime về trạng thái duyệt nhóm, lời mời kết nối và phản hồi xử lý báo cáo."
      />
      <NotificationsCenter userId={user.userId} initialItems={initialItems} />
    </PageTransition>
  );
}
