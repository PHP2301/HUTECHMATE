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
  UserMinus,
  X,
  XCircle,
} from "lucide-react";
import { StatusPill } from "@/components/shared/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ErrorSummary, Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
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
import { formatDateVi, formatRelativeTimeVi } from "@/lib/utils/format";
import type { ModerationStatus, ProjectGroupStatus } from "@/types/database";
import type { JoinRequestItem } from "@/types/domain";

export interface ProjectGroupHeaderActionsProps {
  groupId: string;
  isAuthenticated: boolean;
  isActiveMember: boolean;
  isLeader: boolean;
  operationalStatus: ProjectGroupStatus;
  conversationId: string | null;
}

export function ProjectGroupHeaderActions({
  groupId,
  isAuthenticated,
  isActiveMember,
  isLeader,
  operationalStatus,
  conversationId,
}: ProjectGroupHeaderActionsProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [busy, setBusy] = React.useState<boolean>(false);
  const [leaveOpen, setLeaveOpen] = React.useState<boolean>(false);
  const [closeOpen, setCloseOpen] = React.useState<boolean>(false);
  const [reportOpen, setReportOpen] = React.useState<boolean>(false);
  const [reportReason, setReportReason] = React.useState<string>("");
  const [reportDetails, setReportDetails] = React.useState<string>("");

  const handleLeave = async () => {
    setBusy(true);
    try {
      const res = await leaveProjectGroupAction({ groupId });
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
        title: "Đã rời nhóm đồ án",
        description: "Quyền truy cập phòng chat nhóm đã được thu hồi.",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleClose = async () => {
    setBusy(true);
    try {
      const res = await closeProjectGroupAction({ groupId });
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

  const handleReport = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await submitReportAction({
        targetType: "project_group",
        targetId: groupId,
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
        description: "Quản trị viên sẽ xem xét thông tin này.",
        variant: "success",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isActiveMember && (
        <Button asChild variant="primary" size="sm">
          <Link href={conversationId ? `/messages?c=${conversationId}` : "/messages"}>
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
                Sau khi rời nhóm, bạn sẽ không còn là thành viên và quyền truy cập phòng chat nhóm sẽ bị thu hồi ngay lập tức.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLeaveOpen(false)}>
                Hủy
              </Button>
              <Button type="button" variant="destructive" loading={busy} onClick={handleLeave}>
                Rời nhóm
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {isLeader && operationalStatus === "recruiting" && (
        <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="secondary" size="sm">
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Đóng tuyển</span>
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
              <Button type="button" variant="outline" onClick={() => setCloseOpen(false)}>
                Hủy
              </Button>
              <Button type="button" variant="destructive" loading={busy} onClick={handleClose}>
                Xác nhận đóng tuyển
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
                Gửi phản ánh nếu nhóm có nội dung spam hoặc vi phạm quy định cộng đồng.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleReport} className="space-y-4">
              <Field id="project-report-reason">
                <FieldLabel required>Lý do báo cáo</FieldLabel>
                <Input
                  id="project-report-reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Ví dụ: Nội dung không phù hợp hoặc spam"
                  minLength={4}
                  maxLength={120}
                  required
                />
              </Field>
              <Field id="project-report-details">
                <FieldLabel>Chi tiết bổ sung</FieldLabel>
                <Textarea
                  id="project-report-details"
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Mô tả thêm để quản trị viên xem xét..."
                  maxLength={1000}
                />
              </Field>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setReportOpen(false)}>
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
  );
}

export interface ProjectJoinRequestBoxProps {
  groupId: string;
  recruitingRoles: string[];
  isAuthenticated: boolean;
  isActiveMember: boolean;
  myPendingRequestId: string | null;
  moderationStatus: ModerationStatus;
  operationalStatus: ProjectGroupStatus;
  currentMemberCount: number;
  maxMembers: number;
}

export function ProjectJoinRequestBox({
  groupId,
  recruitingRoles,
  isAuthenticated,
  isActiveMember,
  myPendingRequestId,
  moderationStatus,
  operationalStatus,
  currentMemberCount,
  maxMembers,
}: ProjectJoinRequestBoxProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [desiredRole, setDesiredRole] = React.useState<string>(
    recruitingRoles[0] ?? "",
  );
  const [message, setMessage] = React.useState<string>("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>(
    {},
  );
  const [formErrors, setFormErrors] = React.useState<string[]>([]);
  const [submitCount, setSubmitCount] = React.useState<number>(0);
  const [busy, setBusy] = React.useState<boolean>(false);

  if (isActiveMember) {
    return null;
  }

  if (!isAuthenticated) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Ứng tuyển tham gia nhóm</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-text-secondary">
            Đăng nhập bằng tài khoản sinh viên để gửi yêu cầu tham gia và xem mức độ phù hợp kỹ năng của bạn với nhóm này.
          </p>
          <Button asChild variant="primary" className="w-full">
            <Link href={`/login?next=${encodeURIComponent(`/projects/${groupId}`)}`}>
              Đăng nhập để ứng tuyển
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (myPendingRequestId) {
    const handleWithdraw = async () => {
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

    return (
      <Card className="border-border bg-primary-container">
        <CardHeader>
          <CardTitle className="text-primary-hover">
            Yêu cầu tham gia đang chờ duyệt
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-primary-hover">
            Bạn đã gửi yêu cầu tham gia nhóm này. Trưởng nhóm sẽ xem xét và phản hồi qua thông báo.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={busy}
            onClick={handleWithdraw}
          >
            Rút yêu cầu tham gia
          </Button>
        </CardContent>
      </Card>
    );
  }

  const canApply =
    moderationStatus === "approved" &&
    operationalStatus === "recruiting" &&
    currentMemberCount < maxMembers;

  if (!canApply) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Trạng thái nhận thành viên</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-text-secondary">
            {moderationStatus !== "approved"
              ? "Nhóm đồ án đang chờ kiểm duyệt nên chưa tiếp nhận yêu cầu tham gia."
              : currentMemberCount >= maxMembers || operationalStatus === "full"
                ? "Nhóm đã đủ số thành viên tối đa."
                : "Nhóm hiện đã ngừng tuyển thành viên."}
          </p>
        </CardContent>
      </Card>
    );
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setFieldErrors({});
    setFormErrors([]);

    try {
      const res = await submitJoinRequestAction({
        projectGroupId: groupId,
        desiredRole,
        message,
      });
      if (!res.ok) {
        setFieldErrors(res.error.fieldErrors ?? {});
        setFormErrors([res.error.message]);
        setSubmitCount((c) => c + 1);
        return;
      }
      toast({
        title: "Đã gửi yêu cầu tham gia",
        description: "Trưởng nhóm sẽ xem xét yêu cầu của bạn.",
        variant: "success",
      });
      setMessage("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gửi yêu cầu tham gia nhóm</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorSummary errors={formErrors} focusTrigger={submitCount} />

          <Field id="desiredRole">
            <FieldLabel required>Vai trò muốn đảm nhận</FieldLabel>
            {recruitingRoles.length > 0 ? (
              <div className="space-y-2">
                <NativeSelect
                  id="desiredRoleSelect"
                  value={recruitingRoles.includes(desiredRole) ? desiredRole : "__custom"}
                  onChange={(e) => {
                    if (e.target.value !== "__custom") {
                      setDesiredRole(e.target.value);
                    } else {
                      setDesiredRole("");
                    }
                  }}
                >
                  {recruitingRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                  <option value="__custom">Vai trò khác...</option>
                </NativeSelect>
                {!recruitingRoles.includes(desiredRole) && (
                  <Input
                    id="desiredRole"
                    value={desiredRole}
                    error={Boolean(fieldErrors.desiredRole?.length)}
                    onChange={(e) => setDesiredRole(e.target.value)}
                    placeholder="Nhập vai trò cụ thể của bạn..."
                  />
                )}
              </div>
            ) : (
              <Input
                id="desiredRole"
                value={desiredRole}
                error={Boolean(fieldErrors.desiredRole?.length)}
                onChange={(e) => setDesiredRole(e.target.value)}
                placeholder="Ví dụ: Frontend, Backend, UI/UX..."
              />
            )}
            <FieldError>{fieldErrors.desiredRole?.[0]}</FieldError>
          </Field>

          <Field id="joinMessage">
            <FieldLabel required>Lời nhắn giới thiệu</FieldLabel>
            <Textarea
              id="joinMessage"
              value={message}
              error={Boolean(fieldErrors.message?.length)}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Giới thiệu ngắn gọn kinh nghiệm, kỹ năng và thời gian bạn có thể tham gia làm đồ án..."
              rows={3}
            />
            <FieldError>{fieldErrors.message?.[0]}</FieldError>
          </Field>

          <Button type="submit" variant="primary" className="w-full" loading={busy}>
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Gửi yêu cầu tham gia</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export interface ProjectLeaderPanelProps {
  groupId: string;
  currentLeaderId: string;
  members: ProjectGroupMemberDetail[];
  joinRequests: JoinRequestItem[];
}

export function ProjectLeaderPanel({
  groupId,
  currentLeaderId,
  members,
  joinRequests,
}: ProjectLeaderPanelProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<JoinRequestItem | null>(
    null,
  );
  const [rejectNote, setRejectNote] = React.useState<string>("");
  const [confirmRemove, setConfirmRemove] =
    React.useState<ProjectGroupMemberDetail | null>(null);
  const [confirmTransfer, setConfirmTransfer] =
    React.useState<ProjectGroupMemberDetail | null>(null);

  const pendingRequests = joinRequests.filter((r) => r.status === "pending");
  const otherMembers = members.filter((m) => m.userId !== currentLeaderId);

  const handleAccept = async (requestId: string) => {
    setBusyKey(`accept-${requestId}`);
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
        description: "Thành viên đã được thêm vào nhóm và phòng chat nhóm.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyKey(`reject-${rejectTarget.id}`);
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
      setBusyKey(null);
    }
  };

  const handleRemoveMember = async () => {
    if (!confirmRemove) return;
    setBusyKey(`remove-${confirmRemove.userId}`);
    try {
      const res = await removeProjectMemberAction({
        groupId,
        userId: confirmRemove.userId,
      });
      if (!res.ok) {
        toast({
          title: "Không thể mời thành viên rời nhóm",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setConfirmRemove(null);
      toast({
        title: "Đã gỡ thành viên khỏi nhóm",
        description: "Quyền phòng chat của thành viên đã được thu hồi.",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const handleTransferLeadership = async () => {
    if (!confirmTransfer) return;
    setBusyKey(`transfer-${confirmTransfer.userId}`);
    try {
      const res = await transferLeadershipAction({
        groupId,
        userId: confirmTransfer.userId,
      });
      if (!res.ok) {
        toast({
          title: "Không thể chuyển quyền trưởng nhóm",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setConfirmTransfer(null);
      toast({
        title: "Đã chuyển quyền trưởng nhóm",
        description: `${confirmTransfer.displayName} hiện là trưởng nhóm mới.`,
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            Quản lý yêu cầu tham gia ({pendingRequests.length} chờ duyệt)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {pendingRequests.length === 0 ? (
            <p className="text-sm text-text-secondary">
              Hiện không có yêu cầu tham gia nào đang chờ xét duyệt.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-border bg-surface p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-text-primary">
                          {req.applicantName}
                        </span>
                        <Badge variant="primary">{req.desiredRole}</Badge>
                        {req.applicantMajor && (
                          <span className="text-xs text-text-secondary">
                            {req.applicantMajor}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        Gửi {formatRelativeTimeVi(req.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        loading={busyKey === `accept-${req.id}`}
                        disabled={busyKey !== null}
                        onClick={() => handleAccept(req.id)}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Chấp nhận</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyKey !== null}
                        onClick={() => {
                          setRejectTarget(req);
                          setRejectNote("");
                        }}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Từ chối</span>
                      </Button>
                    </div>
                  </div>

                  <p className="text-sm text-text-primary">{req.message}</p>

                  {req.applicantSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {req.applicantSkills.map((skillName) => (
                        <Badge key={skillName} variant="secondary">
                          {skillName}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {joinRequests.some((r) => r.status !== "pending") && (
            <div className="border-t border-border pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                Lịch sử xét duyệt gần đây
              </p>
              <div className="space-y-1.5">
                {joinRequests
                  .filter((r) => r.status !== "pending")
                  .slice(0, 5)
                  .map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary"
                    >
                      <span>
                        {req.applicantName} ({req.desiredRole}) ·{" "}
                        {formatDateVi(req.createdAt)}
                      </span>
                      <StatusPill status={req.status} />
                    </div>
                  ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {otherMembers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Quản lý thành viên (Trưởng nhóm)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {otherMembers.map((member) => (
              <div
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
              >
                <div>
                  <p className="text-sm font-medium text-text-primary">
                    {member.displayName}
                  </p>
                  <p className="text-xs text-text-secondary">
                    {member.positionLabel ?? "Thành viên"} · Tham gia{" "}
                    {formatDateVi(member.joinedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmTransfer(member)}
                  >
                    <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chuyển trưởng nhóm</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => setConfirmRemove(member)}
                  >
                    <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Gỡ thành viên</span>
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Từ chối yêu cầu tham gia</DialogTitle>
            <DialogDescription>
              Bạn có thể để lại ghi chú ngắn cho {rejectTarget?.applicantName}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <Field id="reject-note">
              <FieldLabel>Ghi chú phản hồi (tùy chọn)</FieldLabel>
              <Textarea
                id="reject-note"
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="Ví dụ: Nhóm đã đủ vị trí Backend cho đợt này."
                maxLength={300}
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
                type="submit"
                variant="destructive"
                loading={Boolean(rejectTarget && busyKey === `reject-${rejectTarget.id}`)}
              >
                Xác nhận từ chối
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(confirmRemove)}
        onOpenChange={(open) => {
          if (!open) setConfirmRemove(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận gỡ thành viên</DialogTitle>
            <DialogDescription>
              Thành viên {confirmRemove?.displayName} sẽ bị gỡ khỏi nhóm và thu hồi quyền truy cập phòng chat nhóm ngay lập tức.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmRemove(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={Boolean(
                confirmRemove && busyKey === `remove-${confirmRemove.userId}`,
              )}
              onClick={handleRemoveMember}
            >
              Gỡ khỏi nhóm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(confirmTransfer)}
        onOpenChange={(open) => {
          if (!open) setConfirmTransfer(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chuyển quyền trưởng nhóm</DialogTitle>
            <DialogDescription>
              Bạn chắc chắn muốn chuyển quyền trưởng nhóm cho{" "}
              {confirmTransfer?.displayName}? Sau khi chuyển, bạn sẽ trở thành thành viên thường.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmTransfer(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={Boolean(
                confirmTransfer && busyKey === `transfer-${confirmTransfer.userId}`,
              )}
              onClick={handleTransferLeadership}
            >
              Xác nhận chuyển quyền
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
