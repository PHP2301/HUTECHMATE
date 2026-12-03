import Link from "next/link";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { listMyProjectGroups } from "@/features/project-groups/queries";
import { listMyRecruitmentPosts } from "@/features/recruitment/queries";
import { listMyStudyGroups } from "@/features/study-groups/queries";
import { requireAuthPage } from "@/lib/auth/guards";
import { MyGroupsClient } from "./my-groups-client";

export const dynamic = "force-dynamic";

export default async function MyGroupsPage() {
  const user = await requireAuthPage("/login?next=/my-groups");

  const [projectData, studyGroups, recruitmentPosts] = await Promise.all([
    listMyProjectGroups(user.userId),
    listMyStudyGroups(user.userId),
    listMyRecruitmentPosts(user.userId),
  ]);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Trang chủ", href: "/dashboard" },
          { label: "Nhóm của tôi" },
        ]}
        title="Nhóm của tôi"
        description="Quản lý các nhóm đồ án, nhóm học vượt, yêu cầu tham gia đang chờ xử lý và bài đăng tìm đồng đội."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/study-groups/new">Tạo nhóm học vượt</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/projects/new">Tạo nhóm đồ án</Link>
            </Button>
          </div>
        }
      />

      <MyGroupsClient
        currentUserId={user.userId}
        projectGroups={projectData.groups}
        studyGroups={studyGroups}
        incomingRequests={projectData.incomingRequests}
        outgoingRequests={projectData.outgoingRequests}
        recruitmentPosts={recruitmentPosts}
      />
    </PageTransition>
  );
}
