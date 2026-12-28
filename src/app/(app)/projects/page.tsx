import Link from "next/link";
import { PageTransition } from "@/components/motion/page-transition";
import { FolderKanban, Plus } from "lucide-react";
import { CampusHeader } from "@/components/shared/campus-header";
import { Button } from "@/components/ui/button";
import { getProfileReferenceData } from "@/features/profile/queries";
import { ProjectsBrowser } from "@/features/project-groups/components/projects-browser";
import { listProjectGroups } from "@/features/project-groups/queries";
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
  const pageSize = 6;

  const user = await getVerifiedUser();

  const recommended = Boolean(user) && readSingleParam(params.sort) === "match";
  const [refData, projectResult] = await Promise.all([
    getProfileReferenceData(),
    listProjectGroups(
      {
        query,
        projectType,
        majorId: majorIdParam === "all" ? undefined : majorIdParam,
        skillId: skillIdParam === "all" ? undefined : skillIdParam,
        role: roleParam,
        recommended,
        onlyMissingSlots,
        page,
        pageSize,
      },
      user?.userId,
    ),
  ]);

  return (
    <PageTransition className="space-y-6">
      <CampusHeader
        icon={FolderKanban}
        title="Nhóm đồ án"
        detail="Tìm đồng đội theo kỹ năng và vai trò bạn muốn đảm nhận."
      >
        <Button asChild size="sm" className="rounded-xl">
          <Link href={`/projects/new?type=${projectType}`}>
            <Plus className="size-4" aria-hidden />
            Tạo nhóm<span className="sr-only"> đồ án</span>
          </Link>
        </Button>
      </CampusHeader>

      <ProjectsBrowser
        groups={projectResult.items}
        totalGroups={projectResult.total}
        recommended={recommended}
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
