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
  const postType = readSingleParam(params.postType) || "all";
  const projectType = readSingleParam(params.projectType) || "all";
  const majorId = readSingleParam(params.majorId) || "all";
  const onlyOpen = readSingleParam(params.onlyOpen) !== "0";
  const page = Math.max(1, Number(readSingleParam(params.page)) || 1);
  const pageSize = 12;

  const user = await getVerifiedUser();

  const [postsResult, refData, myProjectGroups, myPosts] = await Promise.all([
    listRecruitmentPosts({
      query,
      postType:
        postType === "seeking_group" || postType === "recruiting_members"
          ? postType
          : undefined,
      projectType:
        projectType === "specialized" || projectType === "graduation"
          ? projectType
          : undefined,
      majorId: majorId === "all" ? undefined : majorId,
      onlyOpen,
      page,
      pageSize,
    }),
    getProfileReferenceData(),
    user ? listMyProjectGroups(user.userId) : Promise.resolve(null),
    user ? listMyRecruitmentPosts(user.userId) : Promise.resolve([]),
  ]);

  const myLedGroups = (myProjectGroups?.groups ?? []).filter(
    (g) => g.leaderId === user?.userId,
  );

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Trang chủ", href: "/dashboard" },
          { label: "Tìm đồng đội" },
        ]}
        title="Bảng tin Tìm nhóm & Tuyển thành viên"
        description="Đăng tin tìm nhóm đồ án hoặc tuyển thành viên theo chuyên ngành và vai trò còn thiếu."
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
        initialPostType={postType}
        initialProjectType={projectType}
        initialMajorId={majorId}
        initialOnlyOpen={onlyOpen}
        isAuthenticated={Boolean(user)}
        currentUserId={user?.userId ?? null}
      />
    </PageTransition>
  );
}
