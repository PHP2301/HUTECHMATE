"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, CheckSquare, EyeOff, X } from "lucide-react";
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
} from "@/components/ui/dialog";
import { ErrorSummary, Field, FieldError, FieldHint, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusPill } from "@/components/shared/status-pill";
import { moderateEntityAction } from "@/features/admin/actions";
import type { PendingApprovalsBundle } from "@/features/admin/queries";
import { formatRelativeTimeVi } from "@/lib/utils/format";

export interface ApprovalsClientProps {
  bundle: PendingApprovalsBundle;
}

interface ModerationModalState {
  targetType: "study_group" | "project_group" | "recruitment_post";
  targetId: string;
  title: string;
  action: "reject" | "hide";
}

export function ApprovalsClient({ bundle }: ApprovalsClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [modal, setModal] = React.useState<ModerationModalState | null>(null);
  const [reason, setReason] = React.useState("");
  const [modalErrors, setModalErrors] = React.useState<string[]>([]);
  const [submitCount, setSubmitCount] = React.useState(0);

  const handleApprove = async (
    targetType: "study_group" | "project_group" | "recruitment_post",
    targetId: string,
    title: string,
  ) => {
    const key = `${targetType}:${targetId}`;
    setBusyKey(key);
    try {
      const res = await moderateEntityAction({
        targetType,
        targetId,
        action: "approve",
      });
      if (!res.ok) {
        toast({
          title: "Không thể duyệt nội dung",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: "Đã phê duyệt",
        description: `"${title}" đã được duyệt và hiển thị công khai.`,
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmRejectOrHide = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!modal) return;
    setSubmitCount((c) => c + 1);

    if (reason.trim().length < 4) {
      setModalErrors(["Bắt buộc nhập lý do tối thiểu 4 ký tự khi từ chối hoặc ẩn nội dung."]);
      return;
    }

    const key = `${modal.targetType}:${modal.targetId}`;
    setBusyKey(key);
    setModalErrors([]);
    try {
      const res = await moderateEntityAction({
        targetType: modal.targetType,
        targetId: modal.targetId,
        action: modal.action,
        reason: reason.trim(),
      });
      if (!res.ok) {
        setModalErrors([res.error.message]);
        return;
      }
      toast({
        title: modal.action === "reject" ? "Đã từ chối nội dung" : "Đã ẩn nội dung",
        description: `Đã ghi nhận lý do vào nhật ký kiểm duyệt và thông báo tới người tạo.`,
        variant: "success",
      });
      setModal(null);
      setReason("");
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const openRejectDialog = (
    targetType: "study_group" | "project_group" | "recruitment_post",
    targetId: string,
    title: string,
    action: "reject" | "hide",
  ) => {
    setModal({ targetType, targetId, title, action });
    setReason("");
    setModalErrors([]);
    setSubmitCount(0);
  };

  return (
    <div className="space-y-4">
      <Tabs defaultValue="study">
        <TabsList>
          <TabsTrigger value="study">
            Nhóm học vượt ({bundle.studyGroups.length})
          </TabsTrigger>
          <TabsTrigger value="projects">
            Nhóm đồ án ({bundle.projectGroups.length})
          </TabsTrigger>
          <TabsTrigger value="recruitment">
            Bài tuyển thành viên ({bundle.recruitmentPosts.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="study" className="space-y-3">
          {bundle.studyGroups.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title="Không có nhóm học vượt chờ duyệt"
              description="Tất cả đề xuất mở lớp học vượt đã được xử lý."
            />
          ) : (
            bundle.studyGroups.map((sg) => {
              const key = `study_group:${sg.id}`;
              return (
                <Card key={sg.id}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary" className="font-mono">
                            {sg.courseCode}
                          </Badge>
                          <StatusPill status={sg.demandReason} />
                          <StatusPill status={sg.moderationStatus} />
                        </div>
                        <CardTitle className="text-base">{sg.title}</CardTitle>
                        <p className="text-xs text-text-secondary">
                          {sg.courseName} · Người tạo: {sg.creatorName} · Mục tiêu {sg.targetSize}/{sg.maxSize} SV ·{" "}
                          {formatRelativeTimeVi(sg.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          loading={busyKey === key}
                          onClick={() => void handleApprove("study_group", sg.id, sg.title)}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Duyệt
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyKey === key}
                          onClick={() => openRejectDialog("study_group", sg.id, sg.title, "reject")}
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Từ chối
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyKey === key}
                          onClick={() => openRejectDialog("study_group", sg.id, sg.title, "hide")}
                        >
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Ẩn
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  {sg.description && (
                    <CardContent className="pt-0">
                      <p className="text-sm text-text-secondary whitespace-pre-wrap">{sg.description}</p>
                    </CardContent>
                  )}
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="projects" className="space-y-3">
          {bundle.projectGroups.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title="Không có nhóm đồ án chờ duyệt"
              description="Tất cả nhóm đồ án chuyên ngành và tốt nghiệp đã được xử lý."
            />
          ) : (
            bundle.projectGroups.map((pg) => {
              const key = `project_group:${pg.id}`;
              return (
                <Card key={pg.id}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill status={pg.projectType} />
                          <StatusPill status={pg.moderationStatus} />
                        </div>
                        <CardTitle className="text-base">{pg.title}</CardTitle>
                        <p className="text-xs text-text-secondary">
                          Ngành: {pg.majorName} · Trưởng nhóm: {pg.leaderName} · Tối đa {pg.maxMembers} thành viên ·{" "}
                          {formatRelativeTimeVi(pg.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          loading={busyKey === key}
                          onClick={() => void handleApprove("project_group", pg.id, pg.title)}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Duyệt
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyKey === key}
                          onClick={() => openRejectDialog("project_group", pg.id, pg.title, "reject")}
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Từ chối
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyKey === key}
                          onClick={() => openRejectDialog("project_group", pg.id, pg.title, "hide")}
                        >
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Ẩn
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-sm text-text-secondary whitespace-pre-wrap">{pg.summary}</p>
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="recruitment" className="space-y-3">
          {bundle.recruitmentPosts.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title="Không có bài đăng tuyển chờ duyệt"
              description="Tất cả bài đăng tìm nhóm và tuyển thành viên đã được xử lý."
            />
          ) : (
            bundle.recruitmentPosts.map((rp) => {
              const key = `recruitment_post:${rp.id}`;
              return (
                <Card key={rp.id}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill status={rp.postType} />
                          <StatusPill status={rp.projectType} />
                          <StatusPill status={rp.moderationStatus} />
                        </div>
                        <CardTitle className="text-base">{rp.title}</CardTitle>
                        <p className="text-xs text-text-secondary">
                          Tác giả: {rp.authorName} · {formatRelativeTimeVi(rp.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          loading={busyKey === key}
                          onClick={() => void handleApprove("recruitment_post", rp.id, rp.title)}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Duyệt
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyKey === key}
                          onClick={() => openRejectDialog("recruitment_post", rp.id, rp.title, "reject")}
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Từ chối
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyKey === key}
                          onClick={() => openRejectDialog("recruitment_post", rp.id, rp.title, "hide")}
                        >
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Ẩn
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-sm text-text-secondary whitespace-pre-wrap">{rp.content}</p>
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(modal)}
        onOpenChange={(open) => {
          if (!open) setModal(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {modal?.action === "hide" ? "Ẩn nội dung khỏi hệ thống" : "Từ chối nội dung"}
            </DialogTitle>
            <DialogDescription>
              Nội dung: &ldquo;{modal?.title}&rdquo;. Thao tác này bắt buộc nhập lý do và được ghi vào nhật ký kiểm duyệt.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmRejectOrHide} className="mt-4 space-y-4">
            <ErrorSummary errors={modalErrors} focusTrigger={submitCount} />
            <Field id="moderation-reason">
              <FieldLabel required>Lý do {modal?.action === "hide" ? "ẩn" : "từ chối"}</FieldLabel>
              <Textarea
                id="moderation-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Nhập lý do cụ thể để sinh viên biết cần chỉnh sửa nội dung nào..."
                maxLength={500}
                error={modalErrors.length > 0}
              />
              <FieldHint>Tối thiểu 4 ký tự, tối đa 500 ký tự.</FieldHint>
              <FieldError>{modalErrors[0]}</FieldError>
            </Field>
            <DialogFooter>
              <Button variant="outline" onClick={() => setModal(null)}>
                Hủy
              </Button>
              <Button
                type="submit"
                variant="destructive"
                loading={Boolean(modal && busyKey === `${modal.targetType}:${modal.targetId}`)}
              >
                {modal?.action === "hide" ? "Xác nhận ẩn" : "Xác nhận từ chối"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
