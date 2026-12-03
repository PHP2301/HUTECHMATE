import { PageTransition } from "@/components/motion/page-transition";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { listCourses } from "@/features/courses/queries";
import { getMyFullProfile, getProfileReferenceData } from "@/features/profile/queries";
import { CreateProjectGroupForm } from "@/features/project-groups/components/create-project-group-form";
import { requireAuthPage } from "@/lib/auth/guards";
import type { ProjectType } from "@/types/database";

export const dynamic = "force-dynamic";

interface NewProjectGroupPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readSingleParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

export default async function NewProjectGroupPage({
  searchParams,
}: NewProjectGroupPageProps) {
  const user = await requireAuthPage("/login?next=/projects/new");
  const params = await searchParams;
  const initialType: ProjectType =
    readSingleParam(params.type) === "graduation" ? "graduation" : "specialized";
  const initialCourseId = readSingleParam(params.courseId);

  const [refData, myProfile, projectCoursesResult] = await Promise.all([
    getProfileReferenceData(),
    getMyFullProfile(user.userId),
    listCourses({ category: "project", page: 1, pageSize: 50 }),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Đồ án", href: `/projects?type=${initialType}` },
          { label: "Tạo nhóm đồ án" },
        ]}
        title="Khởi tạo nhóm đồ án mới"
        description="Thiết lập thông tin đề tài, vai trò đang thiếu và kỹ năng yêu cầu để tìm thành viên phù hợp."
      />

      {refData.majors.length === 0 || refData.terms.length === 0 ? (
        <EmptyState
          title="Chưa có dữ liệu ngành học hoặc học kỳ"
          description="Hệ thống cần dữ liệu tham chiếu ngành học và học kỳ trước khi tạo nhóm đồ án."
          actionLabel="Quay lại danh sách Đồ án"
          actionHref="/projects"
        />
      ) : (
        <CreateProjectGroupForm
          majors={refData.majors}
          terms={refData.terms}
          skills={refData.skills}
          projectCourses={projectCoursesResult.items}
          initialType={initialType}
          initialMajorId={myProfile.profile?.major_id ?? ""}
          initialCourseId={initialCourseId}
        />
      )}
    </PageTransition>
  );
}
