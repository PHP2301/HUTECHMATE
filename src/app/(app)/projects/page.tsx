import Link from "next/link";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { getProfileReferenceData } from "@/features/profile/queries";
import { ProjectsBrowser } from "@/features/project-groups/components/projects-browser";
import { listProjectGroups } from "@/features/project-groups/queries";
import { getRecommendedProjectGroups } from "@/features/recommendations/queries";
import { getVerifiedUser } from "@/lib/auth/session";
import type { ProjectType } from "@/types/database";

export const dynamic = "force-dynamic";

interface ProjectsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readSingleParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

export default async function ProjectsPage({ searchParams }: ProjectsPageProps) {
  const params = await searchParams;
  const rawType = readSingleParam(params.type);
  const projectType: ProjectType =
    rawType === "graduation" ? "graduation" : "specialized";
  const query = readSingleParam(params.q);
  const majorId = readSingleParam(params.majorId) || "all";
  const skillId = readSingleParam(params.skillId) || "all";
  const role = readSingleParam(params.role);
  const onlyMissingSlots = readSingleParam(params.missing) === "1";
  const page = Math.max(1, Number(readSingleParam(params.page)) || 1);
  const pageSize = 12;

  const user = await getVerifiedUser();

  const [refData, projectResult, recommendedGroups] = await Promise.all([
    getProfileReferenceData(),
    listProjectGroups(
      {
        query,
        projectType,
        majorId: majorId === "all" ? undefined : majorId,
        skillId: skillId === "all" ? undefined : skillId,
        role,
        onlyMissingSlots,
        page,
        pageSize,
      },
      user?.userId,
    ),
    user
      ? getRecommendedProjectGroups({
          projectType,
          majorId: majorId === "all" ? undefined : majorId,
          page: 1,
          pageSize: 4,
        })
      : Promise.resolve([]),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Trang chủ", href: "/dashboard" },
          { label: "Nhóm đồ án" },
        ]}
        title="Nhóm Đồ án Chuyên ngành & Tốt nghiệp"
        description="Tìm nhóm đồ án phù hợp theo ngành học, vai trò cần tuyển và mức độ đáp ứng kỹ năng (CMP436 / CMP497)."
        actions={
          <Button asChild size="sm">
            <Link href={`/projects/new?type=${projectType}`}>Tạo nhóm đồ án</Link>
          </Button>
        }
      />

      <ProjectsBrowser
        groups={projectResult.items}
        totalGroups={projectResult.total}
        recommendedGroups={recommendedGroups}
        majors={refData.majors}
        skills={refData.skills}
        page={page}
        pageSize={pageSize}
        initialProjectType={projectType}
        initialQuery={query}
        initialMajorId={majorId}
        initialSkillId={skillId}
        initialRole={role}
        initialOnlyMissingSlots={onlyMissingSlots}
        isAuthenticated={Boolean(user)}
      />
    </PageTransition>
  );
}
