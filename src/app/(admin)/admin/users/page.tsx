import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { AdminUsersSkillsManager } from "@/features/admin/components/admin-users-skills-manager";
import { listAdminUsers, listAllSkills } from "@/features/admin/queries";
import { requireAdminPage } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Người dùng & Kỹ năng — Quản trị UniMate",
};

export default async function AdminUsersPage() {
  const [adminUser, users, skills] = await Promise.all([
    requireAdminPage(),
    listAdminUsers({ limit: 100 }),
    listAllSkills(),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Người dùng &amp; Danh mục kỹ năng"
        description="Quản lý trạng thái hoạt động của tài khoản sinh viên và chuẩn hóa danh sách kỹ năng dùng cho hệ thống gợi ý nhóm."
        breadcrumbs={[
          { label: "Quản trị", href: "/admin" },
          { label: "Người dùng" },
        ]}
      />
      <AdminUsersSkillsManager
        currentAdminId={adminUser.userId}
        users={users}
        skills={skills}
      />
    </PageTransition>
  );
}
