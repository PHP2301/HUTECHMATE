import { notFound } from "next/navigation";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { ProjectGroupDetailClient } from "@/features/project-groups/components/project-group-detail-client";
import { getProjectGroupById } from "@/features/project-groups/queries";
import { getVerifiedUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

interface ProjectGroupDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectGroupDetailPage({
  params,
}: ProjectGroupDetailPageProps) {
  const { id } = await params;
  const user = await getVerifiedUser();
  const detail = await getProjectGroupById(id, user?.userId);

  if (!detail) {
    notFound();
  }

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Nhóm đồ án", href: `/projects?type=${detail.group.projectType}` },
          { label: detail.group.title },
        ]}
        title={detail.group.title}
        description={`${detail.group.majorName} · ${detail.group.termName}`}
      />

      <ProjectGroupDetailClient
        group={detail.group}
        members={detail.members}
        joinRequests={detail.joinRequests}
        myPendingRequestId={detail.myPendingRequestId}
        isAuthenticated={Boolean(user)}
        isActiveMember={detail.isActiveMember}
        isLeader={detail.isLeader}
        conversationId={detail.conversationId}
      />
    </PageTransition>
  );
}
