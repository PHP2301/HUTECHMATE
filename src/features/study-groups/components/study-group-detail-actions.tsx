"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flag, LogOut, MessageSquare, UserPlus, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { submitReportAction } from "@/features/moderation/actions";
import {
  closeStudyGroupAction,
  joinStudyGroupAction,
  leaveStudyGroupAction,
} from "@/features/study-groups/actions";
import type {
  ModerationStatus,
  StudyDemandReason,
  StudyGroupStatus,
} from "@/types/database";

export interface StudyGroupDetailActionsProps {
  groupId: string;
  isAuthenticated: boolean;
  isCreator: boolean;
  isJoined: boolean;
  moderationStatus: ModerationStatus;
  operationalStatus: StudyGroupStatus;
  isFull: boolean;
  conversationId: string | null;
}

export function StudyGroupDetailActions({
  groupId,
  isAuthenticated,
  isCreator,
  isJoined,
  moderationStatus,
  operationalStatus,
  isFull,
  conversationId,
}: StudyGroupDetailActionsProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [demandReason, setDemandReason] =
    React.useState<StudyDemandReason>("accelerate");
  const [busy, setBusy] = React.useState<boolean>(false);
  const [leaveOpen, setLeaveOpen] = React.useState<boolean>(false);
  const [closeOpen, setCloseOpen] = React.useState<boolean>(false);
  const [reportOpen, setReportOpen] = React.useState<boolean>(false);
  const [reportReason, setReportReason] = React.useState<string>("");
  const [reportDetails, setReportDetails] = React.useState<string>("");

  const canJoin =
    !isJoined &&
    !isFull &&
    moderationStatus === "approved" &&
    (operationalStatus === "recruiting" || operationalStatus === "target_reached");

  const handleJoin = async () => {
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(`/study-groups/${groupId}`)}`);
      return;
    }

    setBusy(true);
    try {
      const res = await joinStudyGroupAction({ groupId, demandReason });
      if (!res.ok) {
        toast({
          title: "Không thể tham gia nhóm",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: "Tham gia nhóm thành công",
        description:
          res.data.operationalStatus === "target_reached"
            ? "Nhóm đã đạt sĩ số đề xuất."
            : `Sĩ số hiện tại: ${res.data.memberCount}.`,
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    try {
      const res = await leaveStudyGroupAction({ groupId });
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
        title: "Đã rời nhóm học vượt",
        description: `Sĩ số hiện tại được cập nhật còn ${res.data.memberCount}.`,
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
      const res = await closeStudyGroupAction({ groupId });
      if (!res.ok) {
        toast({
          title: "Không thể đóng nhóm",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setCloseOpen(false);
      toast({
        title: "Đã đóng nhóm học vượt",
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await submitReportAction({
        targetType: "study_group",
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
        description: "Quản trị viên sẽ xem xét nội dung này.",
        variant: "success",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {canJoin && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <NativeSelect
              aria-label="Lý do tham gia nhóm"
              value={demandReason}
              onChange={(e) =>
                setDemandReason(e.target.value as StudyDemandReason)
              }
            >
              <option value="accelerate">Học vượt</option>
              <option value="retake">Học lại</option>
              <option value="improve">Học cải thiện</option>
            </NativeSelect>
          </div>
          <Button type="button" variant="primary" loading={busy} onClick={handleJoin}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Tham gia nhóm</span>
          </Button>
        </div>
      )}

      {isJoined && conversationId && (
        <Button asChild variant="primary">
          <Link href={`/messages?c=${conversationId}`}>
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>Mở chat nhóm</span>
          </Link>
        </Button>
      )}

      {isJoined && (
        <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="outline">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Rời nhóm</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Xác nhận rời nhóm học vượt</DialogTitle>
              <DialogDescription>
                Khi rời nhóm, sĩ số nhóm sẽ được cập nhật lại và quyền truy cập phòng chat nhóm sẽ bị thu hồi ngay lập tức.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLeaveOpen(false)}>
                Hủy
              </Button>
              <Button type="button" variant="destructive" loading={busy} onClick={handleLeave}>
                Xác nhận rời nhóm
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {isCreator &&
        (operationalStatus === "recruiting" ||
          operationalStatus === "target_reached") && (
          <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
            <DialogTrigger asChild>
              <Button type="button" variant="secondary">
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Đóng nhóm</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Đóng nhóm học vượt</DialogTitle>
                <DialogDescription>
                  Nhóm đã đóng sẽ ngừng nhận thành viên mới.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCloseOpen(false)}>
                  Hủy
                </Button>
                <Button type="button" variant="destructive" loading={busy} onClick={handleClose}>
                  Đóng nhóm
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
              <DialogTitle>Báo cáo nhóm học vượt</DialogTitle>
              <DialogDescription>
                Báo cáo nội dung sai lệch, spam hoặc vi phạm quy tắc cộng đồng tới quản trị viên.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmitReport} className="space-y-4">
              <Field id="study-report-reason">
                <FieldLabel required>Lý do báo cáo</FieldLabel>
                <Input
                  id="study-report-reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Ví dụ: Thông tin sai lệch hoặc spam"
                  minLength={4}
                  maxLength={120}
                  required
                />
              </Field>
              <Field id="study-report-details">
                <FieldLabel>Mô tả chi tiết</FieldLabel>
                <Textarea
                  id="study-report-details"
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Thông tin bổ sung cho quản trị viên..."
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
