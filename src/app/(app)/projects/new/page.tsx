import { PageTransition } from "@/components/motion/page-transition";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { listCourses } from "@/features/courses/queries";
import { getMyFullProfile, getProfileReferenceData } from "@/features/profile/queries";
import { CreateProjectGroupForm } from "@/features/project-groups/components/create-project-group-form";
import { requireAuthPage } from "@/lib/auth/guards";
import type { ProjectType } from "@/types/database";
import { FolderKanban } from "lucide-react";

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
  const rawType = readSingleParam(params.type);
  const initialProjectType: ProjectType =
    rawType === "graduation" ? "graduation" : "specialized";
  const initialCourseId = readSingleParam(params.courseId);

  const [refData, fullProfile, projectCoursesRes] = await Promise.all([
    getProfileReferenceData(),
    getMyFullProfile(user.userId),
    listCourses({ category: "project", page: 1, pageSize: 50 }),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Nhóm đồ án", href: `/projects?type=${initialProjectType}` },
          { label: "Tạo nhóm mới" },
        ]}
        title="Tạo nhóm đồ án mới"
        description="Khai báo định hướng đề tài, vai trò cần tuyển và kỹ năng yêu cầu để kết nối sinh viên phù hợp."
      />

      {refData.majors.length === 0 || refData.terms.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="Chưa có dữ liệu ngành học hoặc học kỳ"
          description="Hệ thống cần dữ liệu ngành học và học kỳ hoạt động trước khi tạo nhóm đồ án."
          actionLabel="Quay lại Nhóm đồ án"
          actionHref="/projects"
        />
      ) : (
        <CreateProjectGroupForm
          majors={refData.majors}
          terms={refData.terms}
          skills={refData.skills}
          projectCourses={projectCoursesRes.items}
          initialProjectType={initialProjectType}
          initialMajorId={fullProfile.profile?.major_id ?? ""}
          initialCourseId={initialCourseId}
        />
      )}
    </PageTransition>
  );
}
