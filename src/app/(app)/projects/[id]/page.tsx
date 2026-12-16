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
        ]}
        title={group.title}
        description={`${group.majorName} · ${group.termName}`}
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
                ? "Nhóm sẽ hiển thị công khai sau khi được duyệt."
                : group.moderationStatus === "rejected"
                  ? `Nhóm chưa được duyệt${group.rejectionReason ? `: ${group.rejectionReason}` : "."}`
                  : `Nhóm hiện đang bị ẩn${group.rejectionReason ? `: ${group.rejectionReason}` : "."}`}
            </p>
          </div>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
        <div className="space-y-4 lg:col-start-1 lg:row-start-1">
          <Card>
            <CardHeader>
              <CardTitle>Đề tài</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-line text-sm leading-relaxed text-text-primary">
                {group.summary}
              </p>

              {group.recruitingRoles.length > 0 && (
                <div className="space-y-1.5 border-t border-border pt-4">
                  <p className="text-xs font-semibold text-text-secondary">
                    Vị trí tuyển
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
              <CardTitle>Kỹ năng</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {group.skills.length === 0 ? (
                <p className="text-sm text-text-secondary">
                  Chưa có yêu cầu kỹ năng.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-primary-hover">
                      Bắt buộc
                    </p>
                    {requiredSkills.length === 0 ? (
                      <p className="text-xs text-text-secondary">Không có kỹ năng bắt buộc.</p>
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
                    <p className="text-xs font-semibold text-text-secondary">
                      Ưu tiên
                    </p>
                    {preferredSkills.length === 0 ? (
                      <p className="text-xs text-text-secondary">Không có kỹ năng ưu tiên.</p>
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
                    <div className="rounded-lg border border-border bg-bg p-3.5 text-xs space-y-1.5">
                      <p className="font-semibold text-text-primary">
                        Đối chiếu hồ sơ
                      </p>
                      <p className="text-[#15803D]">
                        Khớp:{" "}
                        {group.matchedSkills.length > 0
                          ? group.matchedSkills.join(", ")
                          : "Chưa có"}
                      </p>
                      <p className="text-text-secondary">
                        Thiếu:{" "}
                        {group.missingSkills.length > 0
                          ? group.missingSkills.join(", ")
                          : "Không có"}
                      </p>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Thành viên ({members.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                {members.map((member) => (
                  <li
                    key={member.userId}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-text-primary">
                          {member.displayName}
                        </span>
                        {member.memberRole === "leader" ? (
                          <Badge variant="primary">
                            <Crown className="h-3 w-3" aria-hidden="true" />
                            <span>Trưởng nhóm</span>
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-text-secondary">
                        {member.positionLabel || "Thành viên"} ·{" "}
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

        <aside className="order-first min-w-0 space-y-4 lg:order-none lg:col-start-2 lg:row-start-1">
          <Card className="bg-surface-subtle">
            <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={group.projectType} />
                    <StatusPill status={group.operationalStatus} />
                  </div>
                  {group.matchScore !== null ? (
                    <Badge variant={group.matchScore >= 70 ? "success" : "primary"}>
                      {formatMatchScoreLabel(group.matchScore)}
                    </Badge>
                  ) : null}
                </div>
                <div className="grid gap-2.5 text-sm text-text-secondary">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {group.currentMemberCount}/{group.maxMembers} thành viên
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Hạn tuyển {formatDateVi(group.recruitmentDeadline)}
                    </span>
                  </div>
                </div>
              {user && (
                <div className="flex items-center gap-2 border-t border-border pt-3 text-sm text-text-secondary">
                  <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Trưởng nhóm {group.leaderName}</span>
                </div>
              )}
            </CardContent>
          </Card>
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

        </aside>
      </div>
    </PageTransition>
  );
}
