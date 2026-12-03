import Link from "next/link";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { MyGroupsClient } from "@/features/project-groups/components/my-groups-client";
import { listMyProjectGroups } from "@/features/project-groups/queries";
import { listMyRecruitmentPosts } from "@/features/recruitment/queries";
import { listMyStudyGroups } from "@/features/study-groups/queries";
import { requireAuthPage } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function MyGroupsPage() {
  const user = await requireAuthPage("/login?next=/my-groups");

  const [studyGroups, projectData, recruitmentPosts] = await Promise.all([
    listMyStudyGroups(user.userId),
    listMyProjectGroups(user.userId),
    listMyRecruitmentPosts(user.userId),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Nhóm & Yêu cầu của tôi"
        description="Quản lý các nhóm đồ án, nhóm học vượt đã tham gia, theo dõi yêu cầu xin gia nhập và bài đăng tuyển thành viên."
        breadcrumbs={[
          { label: "Trang chủ", href: "/dashboard" },
          { label: "Nhóm của tôi" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/study-groups/new">Tạo nhóm học vượt</Link>
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link href="/projects/new">Tạo nhóm đồ án</Link>
            </Button>
          </div>
        }
      />

      <MyGroupsClient
        currentUserId={user.userId}
        studyGroups={studyGroups}
        projectGroups={projectData.groups}
        incomingRequests={projectData.incomingRequests}
        outgoingRequests={projectData.outgoingRequests}
        recruitmentPosts={recruitmentPosts}
      />
    </PageTransition>
  );
}
