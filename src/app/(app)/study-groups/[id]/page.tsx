import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, BookOpen, Calendar, Info, Users } from "lucide-react";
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
          { label: "Học phần", href: "/courses" },
          { label: "Nhóm học vượt", href: "/courses?tab=groups" },
          { label: group.title },
        ]}
        title={group.title}
        description={`${group.courseCode} — ${group.courseName} · ${group.termName}`}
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
                ? "Nhóm học vượt này đang chờ Quản trị viên kiểm duyệt trước khi hiển thị công khai cho sinh viên khác."
                : group.moderationStatus === "rejected"
                  ? `Nhóm chưa được duyệt${group.rejectionReason ? `: ${group.rejectionReason}` : "."}`
                  : `Nhóm hiện đang bị ẩn${group.rejectionReason ? `: ${group.rejectionReason}` : "."}`}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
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
            <CardContent className="space-y-4 text-sm text-[#0F172A]">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-center gap-2 text-[#64748B]">
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Học kỳ dự kiến: {group.termName || "Chưa cập nhật"}</span>
                </div>
                <div className="flex items-center gap-2 text-[#64748B]">
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Người khởi tạo: {group.creatorName} · {formatDateVi(group.createdAt)}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  Mô tả nhu cầu &amp; khung giờ mong muốn
                </p>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
                  {group.description?.trim()
                    ? group.description
                    : "Người khởi tạo chưa bổ sung mô tả chi tiết cho nhóm học vượt này."}
                </p>
              </div>

              <div>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/courses/${group.courseId}`}>
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    <span>Xem chi tiết học phần {group.courseCode}</span>
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Danh sách thành viên đã ghi nhận ({members.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {members.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  Chưa có thành viên nào tham gia nhóm này.
                </p>
              ) : (
                <ul className="divide-y divide-[#E2E8F0]">
                  {members.map((member) => (
                    <li
                      key={member.userId}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0F172A]">
                            {member.displayName}
                          </span>
                          {member.userId === group.creatorId && (
                            <Badge variant="primary">Người khởi tạo</Badge>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B]">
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

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Tiến độ tập hợp sĩ số</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#0F172A]">
                    {group.memberCount}/{group.targetSize} thành viên mục tiêu
                  </span>
                  <span className="text-xs text-[#64748B]">
                    Tối đa {group.maxSize}
                  </span>
                </div>
                <Progress
                  value={group.memberCount}
                  max={group.targetSize}
                  variant={targetReached ? "success" : "primary"}
                  aria-label={`Sĩ số hiện tại ${group.memberCount} trên ${group.targetSize}`}
                />
                {targetReached ? (
                  <p className="text-sm font-semibold text-[#15803D]">
                    Đã đạt sĩ số đề xuất
                  </p>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    Cần thêm {Math.max(0, group.targetSize - group.memberCount)} sinh viên để đạt sĩ số đề xuất.
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs leading-relaxed text-[#475569]">
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
                  <p>
                    Việc đạt sĩ số đề xuất chỉ mang ý nghĩa tập hợp nhu cầu học vượt, học lại hoặc học cải thiện giữa sinh viên, không đồng nghĩa với thông báo mở lớp chính thức từ nhà trường.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageTransition>
  );
}
