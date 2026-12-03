import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { ApprovalsManager } from "@/features/admin/components/approvals-manager";
import {
  listPendingApprovals,
  listRecentModerationEntities,
} from "@/features/admin/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Duyệt nội dung — Quản trị UniMate",
};

export default async function AdminApprovalsPage() {
  const [pending, recent] = await Promise.all([
    listPendingApprovals(),
    listRecentModerationEntities(),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Kiểm duyệt nội dung"
        description="Phê duyệt, từ chối hoặc ẩn nhóm học vượt, nhóm đồ án và bài đăng tuyển thành viên. Từ chối hoặc ẩn nội dung bắt buộc nhập lý do."
        breadcrumbs={[
          { label: "Quản trị", href: "/admin" },
          { label: "Duyệt nội dung" },
        ]}
      />
      <ApprovalsManager pending={pending} recent={recent} />
    </PageTransition>
  );
}
