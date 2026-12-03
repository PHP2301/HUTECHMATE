import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { getProfileReferenceData } from "@/features/profile/queries";
import { listMyProjectGroups } from "@/features/project-groups/queries";
import { RecruitmentBoard } from "@/features/recruitment/components/recruitment-board";
import {
  listMyRecruitmentPosts,
  listRecruitmentPosts,
} from "@/features/recruitment/queries";
import { getVerifiedUser } from "@/lib/auth/session";
import type { ProjectType, RecruitmentPostType } from "@/types/database";

export const dynamic = "force-dynamic";

interface RecruitmentPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readSingleParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

export default async function RecruitmentPage({
  searchParams,
}: RecruitmentPageProps) {
  const params = await searchParams;
  const query = readSingleParam(params.q);
  const postTypeParam = readSingleParam(params.postType) || "all";
  const projectTypeParam = readSingleParam(params.projectType) || "all";
  const majorIdParam = readSingleParam(params.majorId) || "all";
  const onlyOpen = readSingleParam(params.open) !== "0";
  const page = Math.max(1, Number(readSingleParam(params.page)) || 1);
  const pageSize = 12;

  const user = await getVerifiedUser();

  const [postsResult, refData, myPosts, myProjectGroups] = await Promise.all([
    listRecruitmentPosts({
      query,
      postType:
        postTypeParam === "seeking_group" ||
        postTypeParam === "recruiting_members"
          ? (postTypeParam as RecruitmentPostType)
          : undefined,
      projectType:
        projectTypeParam === "specialized" || projectTypeParam === "graduation"
          ? (projectTypeParam as ProjectType)
          : undefined,
      majorId: majorIdParam === "all" ? undefined : majorIdParam,
      onlyOpen,
      page,
      pageSize,
    }),
    getProfileReferenceData(),
    user ? listMyRecruitmentPosts(user.userId) : Promise.resolve([]),
    user ? listMyProjectGroups(user.userId) : Promise.resolve(null),
  ]);

  const myLedGroups = user && myProjectGroups
    ? myProjectGroups.groups.filter((g) => g.leaderId === user.userId)
    : [];

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Bảng tin Tuyển thành viên & Tìm nhóm"
        description="Đăng tin tìm nhóm đồ án phù hợp hoặc tuyển thành viên bổ sung cho nhóm của bạn."
        breadcrumbs={[
          { label: "Trang chủ", href: "/dashboard" },
          { label: "Tuyển thành viên" },
        ]}
      />

      <RecruitmentBoard
        posts={postsResult.items}
        totalPosts={postsResult.total}
        myPosts={myPosts}
        myLedGroups={myLedGroups}
        majors={refData.majors}
        page={page}
        pageSize={pageSize}
        initialQuery={query}
        initialPostType={postTypeParam}
        initialProjectType={projectTypeParam}
        initialMajorId={majorIdParam}
        initialOnlyOpen={onlyOpen}
        currentUserId={user?.userId ?? null}
      />
    </PageTransition>
  );
}
