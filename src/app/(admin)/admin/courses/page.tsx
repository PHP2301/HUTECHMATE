import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { AdminCoursesManager } from "@/features/admin/components/admin-courses-manager";
import {
  listAdminCourses,
  listAdminUniversities,
} from "@/features/admin/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Quản lý học phần — Quản trị UniMate",
};

export default async function AdminCoursesPage() {
  const [coursesResult, universities] = await Promise.all([
    listAdminCourses(),
    listAdminUniversities(),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Quản lý danh mục học phần"
        description="Import danh mục học phần từ CSV/Excel (hỗ trợ 0 tín chỉ, từ chối cột điểm cá nhân) và cấu hình quyền mở nhóm học vượt."
        breadcrumbs={[
          { label: "Quản trị", href: "/admin" },
          { label: "Học phần" },
        ]}
      />
      <AdminCoursesManager
        courses={coursesResult.courses}
        summary={coursesResult.summary}
        universities={universities}
      />
    </PageTransition>
  );
}
