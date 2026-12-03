import { notFound } from "next/navigation";
import { AlertTriangle, Calendar, Crown, Users } from "lucide-react";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { SkillTag } from "@/components/shared/skill-tag";
import { StatusPill } from "@/components/shared/status-pill";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ProjectGroupHeaderActions,
  ProjectJoinRequestBox,
  ProjectLeaderPanel,
} from "@/features/project-groups/components/project-group-detail-client";
import { getProjectGroupById } from "@/features/project-groups/queries";
import { formatMatchScoreLabel } from "@/features/recommendations/engine";
import { getVerifiedUser } from "@/lib/auth/session";
import { formatDateVi } from "@/lib/utils/format";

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

  const {
    group,
    members,
    joinRequests,
    myPendingRequestId,
    isActiveMember,
    isLeader,
    conversationId,
  } = detail;

  const requiredSkills = group.skills.filter(
    (s) => s.requirementLevel === "required",
  );
  const preferredSkills = group.skills.filter(
    (s) => s.requirementLevel === "preferred",
  );
  const matchedSet = new Set(group.matchedSkills);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Đồ án", href: `/projects?type=${group.projectType}` },
          { label: group.title },
        ]}
        title={group.title}
        description={`${group.majorName} · ${group.termName} · Trưởng nhóm: ${group.leaderName}`}
        actions={
          <ProjectGroupHeaderActions
            groupId={group.id}
            isAuthenticated={Boolean(user)}
            isActiveMember={isActiveMember}
            isLeader={isLeader}
            operationalStatus={group.operationalStatus}
            conversationId={conversationId}
          />
        }
      />

      {group.moderationStatus !== "approved" && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">Trạng thái kiểm duyệt:</span>
              <StatusPill status={group.moderationStatus} />
            </div>
            <p className="text-xs leading-relaxed">
              {group.moderationStatus === "pending"
                ? "Nhóm đồ án này đang chờ Quản trị viên kiểm duyệt trước khi hiển thị công khai."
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
                  <StatusPill status={group.projectType} />
                  <StatusPill status={group.operationalStatus} />
                </div>
                {group.matchScore !== null ? (
                  <Badge variant={group.matchScore >= 70 ? "success" : "primary"}>
                    {formatMatchScoreLabel(group.matchScore)}
                  </Badge>
                ) : (
                  <Badge variant="secondary">Chưa đủ dữ liệu</Badge>
                )}
              </div>
              <CardTitle className="mt-2">Định hướng đề tài</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
                {group.summary}
              </p>

              <div className="grid gap-3 border-t border-[#E2E8F0] pt-4 text-sm text-[#64748B] sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Sĩ số: {group.currentMemberCount}/{group.maxMembers} thành viên
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Hạn tuyển: {formatDateVi(group.recruitmentDeadline)}
                  </span>
                </div>
              </div>

              {group.recruitingRoles.length > 0 && (
                <div className="space-y-1.5 border-t border-[#E2E8F0] pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Vai trò đang cần tuyển
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.recruitingRoles.map((role) => (
                      <Badge key={role} variant="outline">
                        {role}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Kỹ năng yêu cầu &amp; đối chiếu hồ sơ</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {group.skills.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  Nhóm chưa khai báo yêu cầu kỹ năng (Chưa đủ dữ liệu đối chiếu).
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#1D4ED8]">
                      Kỹ năng bắt buộc (trọng số 2)
                    </p>
                    {requiredSkills.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Không có kỹ năng bắt buộc.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {requiredSkills.map((skill) => (
                          <SkillTag
                            key={skill.skillId}
                            name={skill.name}
                            level="required"
                            matched={matchedSet.has(skill.name)}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Kỹ năng ưu tiên (trọng số 1)
                    </p>
                    {preferredSkills.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Không có kỹ năng ưu tiên.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {preferredSkills.map((skill) => (
                          <SkillTag
                            key={skill.skillId}
                            name={skill.name}
                            level="preferred"
                            matched={matchedSet.has(skill.name)}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {user && group.matchScore !== null && (
                    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
                      <p className="font-semibold text-[#0F172A]">
                        Giải thích mức độ phù hợp kỹ năng ({group.matchScore}%):
                      </p>
                      <p className="text-[#15803D]">
                        Đã đáp ứng:{" "}
                        {group.matchedSkills.length > 0
                          ? group.matchedSkills.join(", ")
                          : "Chưa có kỹ năng trùng khớp"}
                      </p>
                      <p className="text-[#64748B]">
                        Còn thiếu:{" "}
                        {group.missingSkills.length > 0
                          ? group.missingSkills.join(", ")
                          : "Không thiếu kỹ năng nào"}
                      </p>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Thành viên hiện tại ({members.length})</CardTitle>
            </CardHeader>
            <CardContent>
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
                        {member.memberRole === "leader" ? (
                          <Badge variant="primary">
                            <Crown className="h-3 w-3" aria-hidden="true" />
                            <span>Trưởng nhóm</span>
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Thành viên</Badge>
                        )}
                      </div>
                      <p className="text-xs text-[#64748B]">
                        Vai trò: {member.positionLabel || "Thành viên"} · Tham gia{" "}
                        {formatDateVi(member.joinedAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {isLeader && (
            <ProjectLeaderPanel
              groupId={group.id}
              currentLeaderId={group.leaderId}
              members={members}
              joinRequests={joinRequests}
            />
          )}
        </div>

        <div className="space-y-6">
          <ProjectJoinRequestBox
            groupId={group.id}
            recruitingRoles={group.recruitingRoles}
            isAuthenticated={Boolean(user)}
            isActiveMember={isActiveMember}
            myPendingRequestId={myPendingRequestId}
            moderationStatus={group.moderationStatus}
            operationalStatus={group.operationalStatus}
            currentMemberCount={group.currentMemberCount}
            maxMembers={group.maxMembers}
          />

          <Card>
            <CardHeader>
              <CardTitle>Thông tin trưởng nhóm</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium text-[#0F172A]">{group.leaderName}</p>
              <p className="text-xs text-[#64748B]">
                Ngành: {group.majorName}
              </p>
              <p className="text-xs text-[#64748B]">
                Cập nhật lần cuối: {formatDateVi(group.updatedAt)}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageTransition>
  );
}
