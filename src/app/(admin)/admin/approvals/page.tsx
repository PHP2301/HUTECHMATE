import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CalendarDays, LibraryBig } from "lucide-react";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { ApprovalsManager } from "@/features/admin/components/approvals-manager";
import { listPendingApprovals, listRecentModerationEntities } from "@/features/admin/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Duyệt nội dung — Quản trị UniMate",
};

export default async function AdminApprovalsPage() {
  const [pending, recent] = await Promise.all([listPendingApprovals(), listRecentModerationEntities()]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Kiểm duyệt nội dung"
        actions={
          <>
            <Button variant="outline" asChild size="sm">
              <Link href="/resources?review=1">
                <LibraryBig className="size-4" aria-hidden />
                Duyệt tài liệu
              </Link>
            </Button>
            <Button variant="outline" asChild size="sm">
              <Link href="/events?review=1">
                <CalendarDays className="size-4" aria-hidden />
                Duyệt sự kiện
              </Link>
            </Button>
          </>
        }
        breadcrumbs={[{ label: "Quản trị", href: "/admin" }, { label: "Duyệt nội dung" }]}
      />
      <ApprovalsManager pending={pending} recent={recent} />
    </PageTransition>
  );
}
