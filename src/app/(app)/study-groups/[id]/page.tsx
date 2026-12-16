import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, BookOpen, Calendar, Users } from "lucide-react";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { StatusPill } from "@/components/shared/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { StudyGroupDetailActions } from "@/features/study-groups/components/study-group-detail-actions";
import { getStudyGroupById } from "@/features/study-groups/queries";
import { getVerifiedUser } from "@/lib/auth/session";
import { formatDateVi } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

interface StudyGroupDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function StudyGroupDetailPage({
  params,
}: StudyGroupDetailPageProps) {
  const { id } = await params;
  const user = await getVerifiedUser();
  const detail = await getStudyGroupById(id, user?.userId);

  if (!detail) {
    notFound();
  }

  const { group, members, conversationId } = detail;
  const isCreator = Boolean(user && user.userId === group.creatorId);
  const targetReached =
    group.operationalStatus === "target_reached" ||
    group.memberCount >= group.targetSize;
  const isFull = group.memberCount >= group.maxSize;

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Nhóm học vượt", href: "/courses?tab=groups" },
        ]}
        title={group.title}
        actions={
          <StudyGroupDetailActions
            groupId={group.id}
            isAuthenticated={Boolean(user)}
            isCreator={isCreator}
            isJoined={group.isJoined}
            moderationStatus={group.moderationStatus}
            operationalStatus={group.operationalStatus}
            isFull={isFull}
            conversationId={conversationId}
          />
        }
      />

      {group.moderationStatus !== "approved" && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">Trạng thái kiểm duyệt:</span>
              <StatusPill status={group.moderationStatus} />
            </div>
            <p className="text-xs leading-relaxed">
              {group.moderationStatus === "pending"
                ? "Nhóm sẽ hiển thị công khai sau khi được duyệt."
                : group.moderationStatus === "rejected"
                  ? `Nhóm chưa được duyệt${group.rejectionReason ? `: ${group.rejectionReason}` : "."}`
                  : `Nhóm hiện đang bị ẩn${group.rejectionReason ? `: ${group.rejectionReason}` : "."}`}
            </p>
          </div>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="space-y-4 lg:col-start-1 lg:row-start-1">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary" className="font-mono">
                    {group.courseCode}
                  </Badge>
                  <Badge variant="outline">{group.courseCredits} tín chỉ</Badge>
                  <StatusPill status={group.demandReason} />
                </div>
                <StatusPill
                  status={targetReached ? "target_reached" : group.operationalStatus}
                />
              </div>
              <CardTitle className="mt-2">{group.courseName}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-text-primary">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-center gap-2 text-text-secondary">
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{group.termName || "Chưa có học kỳ"}</span>
                </div>
                <div className="flex items-center gap-2 text-text-secondary">
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {group.creatorName} · {formatDateVi(group.createdAt)}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-bg p-4">
                <p className="mb-1 text-xs font-semibold text-text-secondary">
                  Nhu cầu và lịch học
                </p>
                <p className="whitespace-pre-line text-sm leading-relaxed text-text-primary">
                  {group.description?.trim()
                    ? group.description
                    : "Chưa có mô tả."}
                </p>
              </div>

              <div>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/courses/${group.courseId}`}>
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    <span>Xem học phần</span>
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Thành viên ({members.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {members.length === 0 ? (
                <p className="text-sm text-text-secondary">
                  Chưa có thành viên.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {members.map((member) => (
                    <li
                      key={member.userId}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-text-primary">
                            {member.displayName}
                          </span>
                          {member.userId === group.creatorId && (
                            <Badge variant="primary">Người khởi tạo</Badge>
                          )}
                        </div>
                        <p className="text-xs text-text-secondary">
                          Tham gia ngày {formatDateVi(member.joinedAt)}
                        </p>
                      </div>
                      <StatusPill status={member.demandReason} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="order-first lg:order-none lg:col-start-2 lg:row-start-1">
          <Card className="bg-surface-subtle">
            <CardHeader>
              <CardTitle>Sĩ số nhóm</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-text-primary">
                    {group.memberCount}/{group.targetSize} mục tiêu
                  </span>
                  <span className="text-xs text-text-secondary">
                    Tối đa {group.maxSize}
                  </span>
                </div>
                <Progress
                  value={group.memberCount}
                  max={group.targetSize}
                  variant={targetReached ? "success" : "primary"}
                  aria-label={`Sĩ số hiện tại ${group.memberCount} trên ${group.targetSize}`}
                />
              </div>
              <p className="text-xs leading-relaxed text-text-secondary">
                Sĩ số chỉ ghi nhận nhu cầu, lớp chính thức do nhà trường thông báo.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </PageTransition>
  );
}
