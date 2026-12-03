"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  EyeOff,
  FolderKanban,
  Megaphone,
  RotateCcw,
  X,
} from "lucide-react";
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

export interface ApprovalsManagerProps {
  pending: PendingApprovalsBundle;
  recent: PendingApprovalsBundle;
}

type ModerationTargetType = "study_group" | "project_group" | "recruitment_post";

interface ReasonDialogState {
  targetType: ModerationTargetType;
  targetId: string;
  targetTitle: string;
  action: "reject" | "hide";
}

export function ApprovalsManager({ pending, recent }: ApprovalsManagerProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [reasonDialog, setReasonDialog] = React.useState<ReasonDialogState | null>(null);
  const [reasonText, setReasonText] = React.useState("");
  const [dialogErrors, setDialogErrors] = React.useState<string[]>([]);
  const [focusTrigger, setFocusTrigger] = React.useState(0);
  const [dialogSubmitting, setDialogSubmitting] = React.useState(false);

  const pendingTotal =
    pending.studyGroups.length + pending.projectGroups.length + pending.recruitmentPosts.length;
  const recentTotal =
    recent.studyGroups.length + recent.projectGroups.length + recent.recruitmentPosts.length;

  const handleDirectAction = async (
    targetType: ModerationTargetType,
    targetId: string,
    action: "approve" | "restore",
  ) => {
    setBusyId(targetId);
    try {
      const res = await moderateEntityAction({
        targetType,
        targetId,
        action,
      });
      if (!res.ok) {
        toast({
          title: "Không thể cập nhật kiểm duyệt",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: action === "approve" ? "Đã phê duyệt nội dung" : "Đã khôi phục nội dung",
        description: "Trạng thái hiển thị và nhật ký kiểm duyệt đã được cập nhật.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const openReasonDialog = (state: ReasonDialogState) => {
    setReasonDialog(state);
    setReasonText("");
    setDialogErrors([]);
  };

  const handleReasonSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reasonDialog) return;

    const trimmed = reasonText.trim();
    if (trimmed.length < 4) {
      setDialogErrors(["Bắt buộc nhập lý do tối thiểu 4 ký tự khi từ chối hoặc ẩn nội dung."]);
      setFocusTrigger((n) => n + 1);
      return;
    }

    setDialogSubmitting(true);
    setDialogErrors([]);
    try {
      const res = await moderateEntityAction({
        targetType: reasonDialog.targetType,
        targetId: reasonDialog.targetId,
        action: reasonDialog.action,
        reason: trimmed,
      });
      if (!res.ok) {
        const fieldMsgs = res.error.fieldErrors?.reason ?? [];
        setDialogErrors(fieldMsgs.length > 0 ? fieldMsgs : [res.error.message]);
        setFocusTrigger((n) => n + 1);
        return;
      }
      toast({
        title: reasonDialog.action === "reject" ? "Đã từ chối nội dung" : "Đã ẩn nội dung",
        description: "Hệ thống đã ghi nhận moderation_logs và gửi thông báo cho người tạo.",
        variant: "success",
      });
      setReasonDialog(null);
      setReasonText("");
      router.refresh();
    } finally {
      setDialogSubmitting(false);
    }
  };

  const renderBundle = (bundle: PendingApprovalsBundle, isPendingMode: boolean) => {
    const count =
      bundle.studyGroups.length + bundle.projectGroups.length + bundle.recruitmentPosts.length;

    if (count === 0) {
      return (
        <EmptyState
          icon={Check}
          title={
            isPendingMode
              ? "Không có nội dung chờ duyệt"
              : "Chưa có nội dung đã xử lý gần đây"
          }
          description={
            isPendingMode
              ? "Tất cả nhóm học vượt, nhóm đồ án và bài đăng tuyển thành viên đã được xem xét."
              : "Các nội dung đã duyệt, từ chối hoặc ẩn sẽ hiển thị tại đây."
          }
        />
      );
    }

    return (
      <div className="space-y-8">
        {/* Study Groups */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#2563EB]" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F172A]">
              Nhóm học vượt ({bundle.studyGroups.length})
            </h2>
          </div>
          {bundle.studyGroups.length === 0 ? (
            <p className="text-sm text-[#64748B]">Không có nhóm học vượt nào trong mục này.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {bundle.studyGroups.map((item) => (
                <Card key={item.id}>
                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="primary" className="font-mono">
                          {item.courseCode}
                        </Badge>
                        <StatusPill status={item.demandReason} />
                        <StatusPill status={item.moderationStatus} />
                      </div>
                      <span className="text-xs text-[#64748B]">
                        {formatRelativeTimeVi(item.createdAt)}
                      </span>
                    </div>
                    <CardTitle className="text-base break-words">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-xs text-[#64748B]">
                      Học phần: <span className="font-medium text-[#0F172A]">{item.courseName}</span>{" "}
                      · Người tạo:{" "}
                      <span className="font-medium text-[#0F172A]">{item.creatorName}</span> · Sĩ
                      số đề xuất: {item.targetSize}/{item.maxSize}
                    </p>
                    {item.description && (
                      <p className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#0F172A] break-words">
                        {item.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {item.moderationStatus === "pending" && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            loading={busyId === item.id}
                            onClick={() => void handleDirectAction("study_group", item.id, "approve")}
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Duyệt</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busyId === item.id}
                            onClick={() =>
                              openReasonDialog({
                                targetType: "study_group",
                                targetId: item.id,
                                targetTitle: item.title,
                                action: "reject",
                              })
                            }
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Từ chối</span>
                          </Button>
                        </>
                      )}
                      {item.moderationStatus !== "hidden" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === item.id}
                          onClick={() =>
                            openReasonDialog({
                              targetType: "study_group",
                              targetId: item.id,
                              targetTitle: item.title,
                              action: "hide",
                            })
                          }
                        >
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Ẩn nội dung</span>
                        </Button>
                      )}
                      {(item.moderationStatus === "hidden" ||
                        item.moderationStatus === "rejected") && (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busyId === item.id}
                          onClick={() => void handleDirectAction("study_group", item.id, "restore")}
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Khôi phục</span>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Project Groups */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-[#2563EB]" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F172A]">
              Nhóm đồ án ({bundle.projectGroups.length})
            </h2>
          </div>
          {bundle.projectGroups.length === 0 ? (
            <p className="text-sm text-[#64748B]">Không có nhóm đồ án nào trong mục này.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {bundle.projectGroups.map((item) => (
                <Card key={item.id}>
                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill status={item.projectType} />
                        <StatusPill status={item.moderationStatus} />
                      </div>
                      <span className="text-xs text-[#64748B]">
                        {formatRelativeTimeVi(item.createdAt)}
                      </span>
                    </div>
                    <CardTitle className="text-base break-words">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-xs text-[#64748B]">
                      Ngành: <span className="font-medium text-[#0F172A]">{item.majorName}</span> ·
                      Trưởng nhóm:{" "}
                      <span className="font-medium text-[#0F172A]">{item.leaderName}</span> · Tối
                      đa {item.maxMembers} thành viên
                    </p>
                    <p className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#0F172A] break-words">
                      {item.summary}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {item.moderationStatus === "pending" && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            loading={busyId === item.id}
                            onClick={() =>
                              void handleDirectAction("project_group", item.id, "approve")
                            }
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Duyệt</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busyId === item.id}
                            onClick={() =>
                              openReasonDialog({
                                targetType: "project_group",
                                targetId: item.id,
                                targetTitle: item.title,
                                action: "reject",
                              })
                            }
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Từ chối</span>
                          </Button>
                        </>
                      )}
                      {item.moderationStatus !== "hidden" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === item.id}
                          onClick={() =>
                            openReasonDialog({
                              targetType: "project_group",
                              targetId: item.id,
                              targetTitle: item.title,
                              action: "hide",
                            })
                          }
                        >
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Ẩn nội dung</span>
                        </Button>
                      )}
                      {(item.moderationStatus === "hidden" ||
                        item.moderationStatus === "rejected") && (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busyId === item.id}
                          onClick={() =>
                            void handleDirectAction("project_group", item.id, "restore")
                          }
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Khôi phục</span>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Recruitment Posts */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#2563EB]" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F172A]">
              Bài đăng tuyển thành viên ({bundle.recruitmentPosts.length})
            </h2>
          </div>
          {bundle.recruitmentPosts.length === 0 ? (
            <p className="text-sm text-[#64748B]">Không có bài đăng nào trong mục này.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {bundle.recruitmentPosts.map((item) => (
                <Card key={item.id}>
                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill status={item.postType} />
                        <StatusPill status={item.projectType} />
                        <StatusPill status={item.moderationStatus} />
                      </div>
                      <span className="text-xs text-[#64748B]">
                        {formatRelativeTimeVi(item.createdAt)}
                      </span>
                    </div>
                    <CardTitle className="text-base break-words">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-xs text-[#64748B]">
                      Tác giả: <span className="font-medium text-[#0F172A]">{item.authorName}</span>
                    </p>
                    <p className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#0F172A] break-words">
                      {item.content}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {item.moderationStatus === "pending" && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            loading={busyId === item.id}
                            onClick={() =>
                              void handleDirectAction("recruitment_post", item.id, "approve")
                            }
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Duyệt</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busyId === item.id}
                            onClick={() =>
                              openReasonDialog({
                                targetType: "recruitment_post",
                                targetId: item.id,
                                targetTitle: item.title,
                                action: "reject",
                              })
                            }
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Từ chối</span>
                          </Button>
                        </>
                      )}
                      {item.moderationStatus !== "hidden" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === item.id}
                          onClick={() =>
                            openReasonDialog({
                              targetType: "recruitment_post",
                              targetId: item.id,
                              targetTitle: item.title,
                              action: "hide",
                            })
                          }
                        >
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Ẩn nội dung</span>
                        </Button>
                      )}
                      {(item.moderationStatus === "hidden" ||
                        item.moderationStatus === "rejected") && (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busyId === item.id}
                          onClick={() =>
                            void handleDirectAction("recruitment_post", item.id, "restore")
                          }
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Khôi phục</span>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  };

  return (
    <>
      <Tabs defaultValue="pending" className="space-y-4">
        <TabsList>
          <TabsTrigger value="pending">Chờ duyệt ({pendingTotal})</TabsTrigger>
          <TabsTrigger value="recent">Đã xử lý gần đây ({recentTotal})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">{renderBundle(pending, true)}</TabsContent>
        <TabsContent value="recent">{renderBundle(recent, false)}</TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(reasonDialog)}
        onOpenChange={(open) => {
          if (!open) setReasonDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reasonDialog?.action === "reject" ? "Từ chối nội dung" : "Ẩn nội dung"}
            </DialogTitle>
            <DialogDescription>
              Bắt buộc nhập lý do rõ ràng cho{" "}
              <span className="font-medium text-[#0F172A]">
                {reasonDialog?.targetTitle ?? "nội dung này"}
              </span>
              . Lý do sẽ được lưu vào nhật ký kiểm duyệt và gửi tới người tạo.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleReasonSubmit} className="mt-4 space-y-4">
            <ErrorSummary errors={dialogErrors} focusTrigger={focusTrigger} />

            <Field id="moderation-reason">
              <FieldLabel required>Lý do kiểm duyệt</FieldLabel>
              <Textarea
                id="moderation-reason"
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="Ví dụ: Nội dung thiếu thông tin học phần hoặc mô tả vai trò chưa rõ ràng."
                maxLength={500}
                error={dialogErrors.length > 0}
              />
              <FieldHint>Tối thiểu 4 ký tự, tối đa 500 ký tự.</FieldHint>
              <FieldError>{dialogErrors[0]}</FieldError>
            </Field>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setReasonDialog(null)}
                disabled={dialogSubmitting}
              >
                Hủy
              </Button>
              <Button type="submit" variant="destructive" loading={dialogSubmitting}>
                {reasonDialog?.action === "reject" ? "Xác nhận từ chối" : "Xác nhận ẩn nội dung"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
