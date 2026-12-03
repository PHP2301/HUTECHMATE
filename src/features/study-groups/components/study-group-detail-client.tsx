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
import type { StudyDemandReason, StudyGroupStatus } from "@/types/database";

export interface StudyGroupDetailActionsProps {
  groupId: string;
  isJoined: boolean;
  isCreator: boolean;
  isApproved: boolean;
  isFull: boolean;
  operationalStatus: StudyGroupStatus;
  conversationId: string | null;
  isAuthenticated: boolean;
}

export function StudyGroupDetailActions({
  groupId,
  isJoined,
  isCreator,
  isApproved,
  isFull,
  operationalStatus,
  conversationId,
  isAuthenticated,
}: StudyGroupDetailActionsProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [demandReason, setDemandReason] =
    React.useState<StudyDemandReason>("accelerate");
  const [busy, setBusy] = React.useState<boolean>(false);

  const [reportOpen, setReportOpen] = React.useState<boolean>(false);
  const [reportReason, setReportReason] = React.useState<string>("");
  const [reportDetails, setReportDetails] = React.useState<string>("");
  const [reporting, setReporting] = React.useState<boolean>(false);

  const canJoin =
    !isJoined &&
    !isFull &&
    isApproved &&
    (operationalStatus === "recruiting" || operationalStatus === "target_reached");

  const handleJoin = async () => {
    if (!isAuthenticated) {
      router.push(`/login?next=/study-groups/${groupId}`);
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
        title: "Đã tham gia nhóm học vượt",
        description:
          res.data.operationalStatus === "target_reached"
            ? "Nhóm đã đạt sĩ số đề xuất."
            : "Bạn đã được thêm vào danh sách thành viên.",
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
      toast({
        title: "Đã rời nhóm học vượt",
        description: "Sĩ số nhóm đã được cập nhật lại.",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleCloseGroup = async () => {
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
      toast({
        title: "Đã đóng nhóm học vượt",
        description: "Nhóm đã ngừng tiếp nhận thành viên mới.",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push(`/login?next=/study-groups/${groupId}`);
      return;
    }
    setReporting(true);
    try {
      const res = await submitReportAction({
        targetType: "study_group",
        targetId: groupId,
        reason: reportReason,
        details: reportDetails,
      });
      if (!res.ok) {
        toast({
          title: "Gửi báo cáo thất bại",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: "Đã gửi báo cáo",
        description: "Ban quản trị sẽ xem xét nội dung này.",
        variant: "success",
      });
      setReportOpen(false);
      setReportReason("");
      setReportDetails("");
    } finally {
      setReporting(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {canJoin && (
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            aria-label="Lý do tham gia"
            value={demandReason}
            onChange={(e) => setDemandReason(e.target.value as StudyDemandReason)}
            className="w-40"
          >
            <option value="accelerate">Học vượt</option>
            <option value="retake">Học lại</option>
            <option value="improve">Học cải thiện</option>
          </NativeSelect>
          <Button
            type="button"
            variant="primary"
            loading={busy}
            onClick={handleJoin}
          >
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
        <Button
          type="button"
          variant="outline"
          loading={busy}
          onClick={handleLeave}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Rời nhóm</span>
        </Button>
      )}

      {isCreator &&
        (operationalStatus === "recruiting" ||
          operationalStatus === "target_reached") && (
          <Button
            type="button"
            variant="destructive"
            loading={busy}
            onClick={handleCloseGroup}
          >
            <XCircle className="h-4 w-4" aria-hidden="true" />
            <span>Đóng nhóm</span>
          </Button>
        )}

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="ghost" size="sm">
            <Flag className="h-4 w-4" aria-hidden="true" />
            <span>Báo cáo</span>
          </Button>
        </DialogTrigger>
        <DialogContent>
          <form onSubmit={handleSubmitReport} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Báo cáo nhóm học vượt</DialogTitle>
              <DialogDescription>
                Nếu nhóm có nội dung sai lệch, spam hoặc không phù hợp quy định cộng đồng, hãy gửi báo cáo cho Quản trị viên.
              </DialogDescription>
            </DialogHeader>

            <Field id="report-reason">
              <FieldLabel required>Lý do báo cáo</FieldLabel>
              <Input
                id="report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Ví dụ: Thông tin môn học không chính xác"
                required
                minLength={4}
                maxLength={120}
              />
            </Field>

            <Field id="report-details">
              <FieldLabel>Mô tả chi tiết</FieldLabel>
              <Textarea
                id="report-details"
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Cung cấp thêm ngữ cảnh để Quản trị viên xử lý nhanh hơn..."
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
              <Button type="submit" variant="destructive" loading={reporting}>
                Gửi báo cáo
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
