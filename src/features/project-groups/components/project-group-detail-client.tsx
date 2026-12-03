"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Crown,
  Flag,
  LogOut,
  MessageSquare,
  Send,
  ShieldCheck,
  UserMinus,
  X,
  XCircle,
} from "lucide-react";
import { SkillTag } from "@/components/shared/skill-tag";
import { StatusPill } from "@/components/shared/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ErrorSummary,
  Field,
  FieldError,
  FieldHint,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { submitReportAction } from "@/features/moderation/actions";
import {
  acceptJoinRequestAction,
  closeProjectGroupAction,
  leaveProjectGroupAction,
  rejectJoinRequestAction,
  removeProjectMemberAction,
  submitJoinRequestAction,
  transferLeadershipAction,
  withdrawJoinRequestAction,
} from "@/features/project-groups/actions";
import type { ProjectGroupMemberDetail } from "@/features/project-groups/queries";
import { formatDateVi } from "@/lib/utils/format";
import type { JoinRequestItem, ProjectGroupListItem } from "@/types/domain";

export interface ProjectGroupDetailClientProps {
  group: ProjectGroupListItem;
  members: ProjectGroupMemberDetail[];
  joinRequests: JoinRequestItem[];
  myPendingRequestId: string | null;
  isAuthenticated: boolean;
  isActiveMember: boolean;
  isLeader: boolean;
  conversationId: string | null;
}

export function ProjectGroupDetailClient({
  group,
  members,
  joinRequests,
  myPendingRequestId,
  isAuthenticated,
  isActiveMember,
  isLeader,
  conversationId,
}: ProjectGroupDetailClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [busy, setBusy] = React.useState<boolean>(false);

  // Join request form state
  const [desiredRole, setDesiredRole] = React.useState<string>(
    group.recruitingRoles[0] ?? "",
  );
  const [joinMessage, setJoinMessage] = React.useState<string>("");
  const [joinErrors, setJoinErrors] = React.useState<string[]>([]);
  const [joinFieldErrors, setJoinFieldErrors] = React.useState<
    Record<string, string[]>
  >({});

  // Reject request dialog state
  const [rejectTarget, setRejectTarget] = React.useState<JoinRequestItem | null>(
    null,
  );
  const [rejectNote, setRejectNote] = React.useState<string>("");

  // Transfer / Remove / Close / Leave / Report dialogs
  const [transferTarget, setTransferTarget] =
    React.useState<ProjectGroupMemberDetail | null>(null);
  const [removeTarget, setRemoveTarget] =
    React.useState<ProjectGroupMemberDetail | null>(null);
  const [closeOpen, setCloseOpen] = React.useState<boolean>(false);
  const [leaveOpen, setLeaveOpen] = React.useState<boolean>(false);
  const [reportOpen, setReportOpen] = React.useState<boolean>(false);
  const [reportReason, setReportReason] = React.useState<string>("");
  const [reportDetails, setReportDetails] = React.useState<string>("");

  const requiredSkills = group.skills.filter(
    (s) => s.requirementLevel === "required",
  );
  const preferredSkills = group.skills.filter(
    (s) => s.requirementLevel === "preferred",
  );
  const matchedSet = new Set(group.matchedSkills);
  const pendingRequests = joinRequests.filter((r) => r.status === "pending");

  const canApply =
    isAuthenticated &&
    !isActiveMember &&
    !myPendingRequestId &&
    group.moderationStatus === "approved" &&
    group.operationalStatus === "recruiting" &&
    group.currentMemberCount < group.maxMembers;

  const handleSubmitJoinRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setJoinErrors([]);
    setJoinFieldErrors({});

    try {
      const res = await submitJoinRequestAction({
        projectGroupId: group.id,
        desiredRole,
        message: joinMessage,
      });
      if (!res.ok) {
        setJoinFieldErrors(res.error.fieldErrors ?? {});
        setJoinErrors([res.error.message]);
        return;
      }
      toast({
        title: "Đã gửi yêu cầu tham gia nhóm",
        description: "Trưởng nhóm sẽ xem xét và phản hồi yêu cầu của bạn.",
        variant: "success",
      });
      setJoinMessage("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawRequest = async () => {
    if (!myPendingRequestId) return;
    setBusy(true);
    try {
      const res = await withdrawJoinRequestAction({ requestId: myPendingRequestId });
      if (!res.ok) {
        toast({
          title: "Không thể rút yêu cầu",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: "Đã rút yêu cầu tham gia",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptRequest = async (requestId: string) => {
    setBusy(true);
    try {
      const res = await acceptJoinRequestAction({ requestId });
      if (!res.ok) {
        toast({
          title: "Không thể chấp nhận yêu cầu",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: "Đã chấp nhận thành viên mới",
        description: `Nhóm hiện có ${res.data.memberCount} thành viên.`,
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleRejectRequest = async () => {
    if (!rejectTarget) return;
    setBusy(true);
    try {
      const res = await rejectJoinRequestAction({
        requestId: rejectTarget.id,
        note: rejectNote,
      });
      if (!res.ok) {
        toast({
          title: "Không thể từ chối yêu cầu",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setRejectTarget(null);
      setRejectNote("");
      toast({
        title: "Đã từ chối yêu cầu tham gia",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setBusy(true);
    try {
      const res = await removeProjectMemberAction({
        groupId: group.id,
        userId: removeTarget.userId,
      });
      if (!res.ok) {
        toast({
          title: "Không thể xóa thành viên",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setRemoveTarget(null);
      toast({
        title: "Đã xóa thành viên khỏi nhóm",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleTransferLeadership = async () => {
    if (!transferTarget) return;
    setBusy(true);
    try {
      const res = await transferLeadershipAction({
        groupId: group.id,
        userId: transferTarget.userId,
      });
      if (!res.ok) {
        toast({
          title: "Không thể chuyển quyền trưởng nhóm",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setTransferTarget(null);
      toast({
        title: "Đã chuyển quyền trưởng nhóm",
        description: `${transferTarget.displayName} hiện là trưởng nhóm mới.`,
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleCloseGroup = async () => {
    setBusy(true);
    try {
      const res = await closeProjectGroupAction({ groupId: group.id });
      if (!res.ok) {
        toast({
          title: "Không thể đóng tuyển",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setCloseOpen(false);
      toast({
        title: "Đã đóng tuyển thành viên",
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveGroup = async () => {
    setBusy(true);
    try {
      const res = await leaveProjectGroupAction({ groupId: group.id });
      if (!res.ok) {
        toast({
          title: "Không thể rời nhóm",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setLeaveOpen(false);
      toast({
        title: "Bạn đã rời nhóm đồ án",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await submitReportAction({
        targetType: "project_group",
        targetId: group.id,
        reason: reportReason,
        details: reportDetails,
      });
      if (!res.ok) {
        toast({
          title: "Không thể gửi báo cáo",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setReportOpen(false);
      setReportReason("");
      setReportDetails("");
      toast({
        title: "Đã gửi báo cáo vi phạm",
        description: "Quản trị viên sẽ kiểm tra nội dung này.",
        variant: "success",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={group.projectType} />
          <StatusPill status={group.operationalStatus} />
          {group.moderationStatus !== "approved" && (
            <StatusPill status={group.moderationStatus} />
          )}
          {group.matchScore !== null ? (
            <Badge variant={group.matchScore >= 70 ? "success" : "primary"}>
              Phù hợp {group.matchScore}% kỹ năng
            </Badge>
          ) : (
            <Badge variant="secondary">Chưa đủ dữ liệu</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isActiveMember && (
            <Button asChild variant="primary" size="sm">
              <Link
                href={
                  conversationId ? `/messages?c=${conversationId}` : "/messages"
                }
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span>Mở chat nhóm</span>
              </Link>
            </Button>
          )}

          {isActiveMember && !isLeader && (
            <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm">
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Rời nhóm</span>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Xác nhận rời nhóm đồ án</DialogTitle>
                  <DialogDescription>
                    Khi rời nhóm, quyền truy cập phòng chat nhóm của bạn sẽ bị thu hồi ngay lập tức.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setLeaveOpen(false)}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    loading={busy}
                    onClick={handleLeaveGroup}
                  >
                    Rời nhóm
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}

          {isAuthenticated && (
            <Dialog open={reportOpen} onOpenChange={setReportOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="ghost" size="sm">
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  <span>Báo cáo</span>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Báo cáo nhóm đồ án</DialogTitle>
                  <DialogDescription>
                    Báo cáo nội dung sai lệch, spam hoặc vi phạm quy tắc cộng đồng tới quản trị viên.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleReportSubmit} className="space-y-4">
                  <Field id="project-report-reason">
                    <FieldLabel required>Lý do báo cáo</FieldLabel>
                    <Input
                      id="project-report-reason"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Ví dụ: Nội dung không phù hợp"
                      minLength={4}
                      maxLength={120}
                      required
                    />
                  </Field>
                  <Field id="project-report-details">
                    <FieldLabel>Mô tả chi tiết</FieldLabel>
                    <Textarea
                      id="project-report-details"
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      maxLength={1000}
                    />
                  </Field>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setReportOpen(false)}
                    >
                      Hủy
                    </Button>
                    <Button type="submit" variant="primary" loading={busy}>
                      Gửi báo cáo
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {group.moderationStatus !== "approved" && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
          <p className="font-semibold">
            Trạng thái kiểm duyệt: {group.moderationStatus === "pending" ? "Chờ duyệt" : group.moderationStatus === "rejected" ? "Từ chối" : "Đã ẩn"}
          </p>
          <p className="mt-1 text-xs">
            {group.moderationStatus === "pending"
              ? "Nhóm đang chờ Quản trị viên duyệt trước khi hiển thị công khai và nhận ứng viên."
              : group.rejectionReason || "Nội dung chưa đạt tiêu chuẩn hiển thị công khai."}
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Tổng quan đề tài &amp; Định hướng</CardTitle>
              <CardDescription>
                Trưởng nhóm: {group.leaderName} · Ngành: {group.majorName} · Học kỳ: {group.termName}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
                {group.summary}
              </p>

              {group.recruitingRoles.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Vai trò đang cần tuyển
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.recruitingRoles.map((r) => (
                      <Badge key={r} variant="primary">
                        {r}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-4 border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
                <span>
                  Thành viên: {group.currentMemberCount}/{group.maxMembers}
                </span>
                <span>
                  Hạn tuyển:{" "}
                  {group.recruitmentDeadline
                    ? formatDateVi(group.recruitmentDeadline)
                    : "Chưa đặt"}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Yêu cầu kỹ năng &amp; Mức độ đáp ứng</CardTitle>
              <CardDescription>
                {group.matchScore !== null
                  ? `Điểm đối chiếu kỹ năng của bạn: ${group.matchScore}% (Bắt buộc trọng số 2, Ưu tiên trọng số 1).`
                  : "Kỹ năng bắt buộc có trọng số 2, kỹ năng ưu tiên có trọng số 1."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {group.skills.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  Chưa đủ dữ liệu — Nhóm chưa khai báo kỹ năng yêu cầu.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                      Kỹ năng bắt buộc (trọng số 2)
                    </p>
                    {requiredSkills.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Không có.</p>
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
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                      Kỹ năng ưu tiên (trọng số 1)
                    </p>
                    {preferredSkills.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Không có.</p>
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

                  {isAuthenticated && group.matchScore !== null && (
                    <div className="grid gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs sm:grid-cols-2">
                      <div>
                        <p className="font-semibold text-[#15803D]">
                          Kỹ năng bạn đã đáp ứng ({group.matchedSkills.length})
                        </p>
                        <p className="mt-1 text-[#0F172A]">
                          {group.matchedSkills.length > 0
                            ? group.matchedSkills.join(", ")
                            : "Chưa trùng kỹ năng nào."}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#B45309]">
                          Kỹ năng bạn còn thiếu ({group.missingSkills.length})
                        </p>
                        <p className="mt-1 text-[#0F172A]">
                          {group.missingSkills.length > 0
                            ? group.missingSkills.join(", ")
                            : "Bạn đã đáp ứng toàn bộ kỹ năng nhóm yêu cầu."}
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                Thành viên đang hoạt động ({members.length}/{group.maxMembers})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-[#E2E8F0]">
                {members.map((member) => {
                  const memberIsLeader = member.memberRole === "leader";
                  return (
                    <li
                      key={member.userId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0F172A]">
                            {member.displayName}
                          </span>
                          {memberIsLeader ? (
                            <Badge variant="primary">
                              <Crown className="h-3 w-3" aria-hidden="true" />
                              <span>Trưởng nhóm</span>
                            </Badge>
                          ) : (
                            <Badge variant="outline">Thành viên</Badge>
                          )}
                          {member.positionLabel && (
                            <Badge variant="secondary">
                              {member.positionLabel}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B]">
                          Tham gia ngày {formatDateVi(member.joinedAt)}
                        </p>
                      </div>

                      {isLeader && !memberIsLeader && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setTransferTarget(member)}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Chuyển trưởng nhóm</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setRemoveTarget(member)}
                          >
                            <UserMinus className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                            <span className="text-[#DC2626]">Xóa</span>
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          {isLeader && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Quản lý trưởng nhóm</CardTitle>
                  <CardDescription>
                    Xét duyệt yêu cầu tham gia ({pendingRequests.length} đang chờ) và điều phối tuyển thành viên.
                  </CardDescription>
                </div>
                {group.operationalStatus === "recruiting" && (
                  <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
                    <DialogTrigger asChild>
                      <Button type="button" variant="secondary" size="sm">
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Đóng tuyển thành viên</span>
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Đóng tuyển thành viên</DialogTitle>
                        <DialogDescription>
                          Nhóm sẽ ngừng nhận yêu cầu tham gia mới từ sinh viên khác.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogFooter>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setCloseOpen(false)}
                        >
                          Hủy
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          loading={busy}
                          onClick={handleCloseGroup}
                        >
                          Xác nhận đóng tuyển
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {pendingRequests.length === 0 ? (
                  <p className="text-sm text-[#64748B]">
                    Hiện không có yêu cầu tham gia nào đang chờ xét duyệt.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {pendingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#0F172A]">
                              {req.applicantName}
                            </p>
                            <p className="text-xs text-[#64748B]">
                              {req.applicantMajor || "Chưa cập nhật ngành"} · Vai trò mong muốn:{" "}
                              <span className="font-medium text-[#0F172A]">
                                {req.desiredRole}
                              </span>
                            </p>
                          </div>
                          <span className="text-xs text-[#64748B]">
                            {formatDateVi(req.createdAt)}
                          </span>
                        </div>

                        {req.applicantSkills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {req.applicantSkills.map((skillName) => (
                              <Badge key={skillName} variant="secondary">
                                {skillName}
                              </Badge>
                            ))}
                          </div>
                        )}

                        <p className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3 text-sm text-[#0F172A]">
                          {req.message}
                        </p>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            loading={busy}
                            onClick={() => handleAcceptRequest(req.id)}
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            <span>Chấp nhận</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setRejectTarget(req)}
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                            <span>Từ chối</span>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Ứng tuyển tham gia nhóm</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isAuthenticated ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#64748B]">
                    Đăng nhập để xem mức độ phù hợp kỹ năng và gửi yêu cầu tham gia nhóm đồ án này.
                  </p>
                  <Button asChild variant="primary" className="w-full">
                    <Link
                      href={`/login?next=${encodeURIComponent(`/projects/${group.id}`)}`}
                    >
                      Đăng nhập để xin gia nhập
                    </Link>
                  </Button>
                </div>
              ) : isActiveMember ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#15803D] font-medium">
                    Bạn hiện là thành viên của nhóm đồ án này.
                  </p>
                  <Button asChild variant="outline" className="w-full">
                    <Link
                      href={
                        conversationId
                          ? `/messages?c=${conversationId}`
                          : "/messages"
                      }
                    >
                      <MessageSquare className="h-4 w-4" aria-hidden="true" />
                      <span>Vào phòng chat nhóm</span>
                    </Link>
                  </Button>
                </div>
              ) : myPendingRequestId ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                    Bạn đã gửi yêu cầu tham gia nhóm này và đang chờ trưởng nhóm xét duyệt.
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    loading={busy}
                    onClick={handleWithdrawRequest}
                  >
                    Rút yêu cầu tham gia
                  </Button>
                </div>
              ) : !canApply ? (
                <p className="text-sm text-[#64748B]">
                  Nhóm hiện không nhận thêm yêu cầu tham gia mới (chưa duyệt, đã đủ thành viên hoặc đã đóng tuyển).
                </p>
              ) : (
                <form onSubmit={handleSubmitJoinRequest} className="space-y-4">
                  <ErrorSummary errors={joinErrors} focusTrigger={joinErrors.length} />

                  <Field id="desiredRole">
                    <FieldLabel required>Vai trò mong muốn đảm nhận</FieldLabel>
                    <Input
                      id="desiredRole"
                      value={desiredRole}
                      error={Boolean(joinFieldErrors.desiredRole?.length)}
                      onChange={(e) => setDesiredRole(e.target.value)}
                      placeholder="Ví dụ: Frontend, Backend, UI/UX"
                      required
                    />
                    <FieldError>{joinFieldErrors.desiredRole?.[0]}</FieldError>
                  </Field>

                  <Field id="joinMessage">
                    <FieldLabel required>Giới thiệu kỹ năng &amp; lời nhắn</FieldLabel>
                    <Textarea
                      id="joinMessage"
                      value={joinMessage}
                      error={Boolean(joinFieldErrors.message?.length)}
                      onChange={(e) => setJoinMessage(e.target.value)}
                      placeholder="Chia sẻ kinh nghiệm, kỹ năng nổi bật hoặc khung thời gian bạn có thể phối hợp..."
                      required
                    />
                    <FieldHint>Từ 5 đến 600 ký tự.</FieldHint>
                    <FieldError>{joinFieldErrors.message?.[0]}</FieldError>
                  </Field>

                  <Button
                    type="submit"
                    variant="primary"
                    className="w-full"
                    loading={busy}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Gửi yêu cầu tham gia</span>
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Reject Request Dialog */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTarget(null);
            setRejectNote("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Từ chối yêu cầu tham gia</DialogTitle>
            <DialogDescription>
              Bạn có thể nhập ghi chú phản hồi ngắn cho {rejectTarget?.applicantName}.
            </DialogDescription>
          </DialogHeader>
          <Field id="reject-note">
            <FieldLabel>Ghi chú (tùy chọn)</FieldLabel>
            <Textarea
              id="reject-note"
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              maxLength={300}
              placeholder="Ví dụ: Nhóm đã đủ vị trí Backend."
            />
          </Field>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={busy}
              onClick={handleRejectRequest}
            >
              Xác nhận từ chối
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Leadership Dialog */}
      <Dialog
        open={Boolean(transferTarget)}
        onOpenChange={(open) => {
          if (!open) setTransferTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chuyển quyền trưởng nhóm</DialogTitle>
            <DialogDescription>
              Bạn có chắc chắn muốn chuyển quyền trưởng nhóm cho{" "}
              <span className="font-semibold text-[#0F172A]">
                {transferTarget?.displayName}
              </span>
              ? Bạn vẫn sẽ giữ vai trò thành viên trong nhóm.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTransferTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={busy}
              onClick={handleTransferLeadership}
            >
              Xác nhận chuyển quyền
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Member Dialog */}
      <Dialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa thành viên khỏi nhóm</DialogTitle>
            <DialogDescription>
              Xác nhận mời{" "}
              <span className="font-semibold text-[#0F172A]">
                {removeTarget?.displayName}
              </span>{" "}
              rời nhóm? Quyền truy cập phòng chat nhóm của thành viên này sẽ bị thu hồi ngay.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRemoveTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={busy}
              onClick={handleRemoveMember}
            >
              Xác nhận xóa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
