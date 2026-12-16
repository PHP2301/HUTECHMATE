import { requireAuthPage } from "@/lib/auth/guards";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { NotificationsCenter } from "@/features/notifications/components/notifications-center";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readNotifications } from "@/features/notifications/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Thông báo — UniMate",
};

export default async function NotificationsPage() {
  const user = await requireAuthPage("/login");
  const initial = await readNotifications(await createSupabaseServerClient(), user.userId).catch(() => null);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Thông báo"
      />
      <NotificationsCenter userId={user.userId} key={user.userId} initial={initial} />
    </PageTransition>
  );
}
