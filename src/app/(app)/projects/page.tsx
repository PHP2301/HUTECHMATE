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
  const projectType: ProjectType =
    readSingleParam(params.type) === "graduation" ? "graduation" : "specialized";
  const query = readSingleParam(params.q);
  const majorIdParam = readSingleParam(params.majorId) || "all";
  const skillIdParam = readSingleParam(params.skillId) || "all";
  const roleParam = readSingleParam(params.role);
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
        majorId: majorIdParam === "all" ? undefined : majorIdParam,
        skillId: skillIdParam === "all" ? undefined : skillIdParam,
        role: roleParam,
        onlyMissingSlots,
        page,
        pageSize,
      },
      user?.userId,
    ),
    user
      ? getRecommendedProjectGroups({
          projectType,
          majorId: majorIdParam === "all" ? undefined : majorIdParam,
          page: 1,
          pageSize: 4,
        })
      : Promise.resolve([]),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Nhóm Đồ án (CMP436 / CMP497)"
        description="Tìm kiếm nhóm Đồ án chuyên ngành và Đồ án tốt nghiệp theo ngành học, kỹ năng yêu cầu và vai trò cần tuyển."
        breadcrumbs={[
          { label: "Trang chủ", href: "/dashboard" },
          { label: "Đồ án" },
        ]}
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
        initialType={projectType}
        initialQuery={query}
        initialMajorId={majorIdParam}
        initialSkillId={skillIdParam}
        initialRole={roleParam}
        initialOnlyMissingSlots={onlyMissingSlots}
        isAuthenticated={Boolean(user)}
      />
    </PageTransition>
  );
}
