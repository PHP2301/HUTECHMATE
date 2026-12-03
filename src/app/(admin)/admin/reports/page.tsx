import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { AdminReportsManager } from "@/features/admin/components/admin-reports-manager";
import { listAdminReports, listModerationLogs } from "@/features/admin/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Báo cáo vi phạm — Quản trị UniMate",
};

export default async function AdminReportsPage() {
  const [reports, logs] = await Promise.all([
    listAdminReports(),
    listModerationLogs(50),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Báo cáo vi phạm &amp; Nhật ký kiểm duyệt"
        description="Xem xét các báo cáo từ sinh viên (bao gồm trích đoạn tin nhắn bị báo cáo) và tra cứu lịch sử xử lý."
        breadcrumbs={[
          { label: "Quản trị", href: "/admin" },
          { label: "Báo cáo vi phạm" },
        ]}
      />
      <AdminReportsManager reports={reports} logs={logs} />
    </PageTransition>
  );
}
