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
import { NativeSelect } from "@/components/ui/select";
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

  const [category, setCategory] = React.useState("all");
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

  const renderBundle = (bundle: PendingApprovalsBundle, emptyTitle: string) => {
    const sections = [
      {
        type: "study_group" as const, label: "Nhóm học vượt", icon: BookOpen,
        items: bundle.studyGroups.map((item) => ({
          ...item, body: item.description,
          meta: [item.courseName, item.creatorName, `${item.targetSize}/${item.maxSize} sĩ số`],
          badges: <><Badge variant="primary" className="font-mono">{item.courseCode}</Badge><StatusPill status={item.demandReason} /></>,
        })),
      },
      {
        type: "project_group" as const, label: "Nhóm đồ án", icon: FolderKanban,
        items: bundle.projectGroups.map((item) => ({
          ...item, body: item.summary,
          meta: [item.majorName, item.leaderName, `Tối đa ${item.maxMembers} thành viên`],
          badges: <StatusPill status={item.projectType} />,
        })),
      },
      {
        type: "recruitment_post" as const, label: "Bài tuyển thành viên", icon: Megaphone,
        items: bundle.recruitmentPosts.map((item) => ({
          ...item, body: item.content, meta: [item.authorName],
          badges: <><StatusPill status={item.postType} /><StatusPill status={item.projectType} /></>,
        })),
      },
    ].filter(({ type, items }) => items.length > 0 && (category === "all" || category === type));

    if (sections.length === 0) {
      return <EmptyState icon={Check} title={emptyTitle} />;
    }

    return (
      <div className="space-y-4">
        {sections.map(({ type, label, icon: Icon, items }) => (
          <section key={type} aria-label={label} className="overflow-hidden rounded-2xl border border-border bg-surface">
            <h2 className="flex items-center gap-2 border-b border-border bg-surface-subtle px-4 py-2.5 text-sm font-semibold">
              <Icon className="size-4 text-primary" aria-hidden="true" />
              {label} <span className="text-text-secondary">({items.length})</span>
            </h2>
            <div className="divide-y divide-border">
              {items.map((item) => (
                <article key={item.id} className="grid items-start gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="min-w-0 space-y-1.5">
                    <h3 className="wrap-break-word text-base font-semibold">{item.title}</h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.badges}
                      <StatusPill status={item.moderationStatus} />
                      <time dateTime={item.createdAt} className="text-xs text-text-secondary">
                        {formatRelativeTimeVi(item.createdAt)}
                      </time>
                    </div>
                    <p className="wrap-break-word text-xs text-text-secondary">{item.meta.filter(Boolean).join(" · ")}</p>
                    {item.body && (
                      <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed">{item.body}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.moderationStatus === "pending" && (
                      <>
                        <Button size="sm" loading={busyId === item.id} onClick={() => void handleDirectAction(type, item.id, "approve")}>
                          <Check className="size-3.5" aria-hidden="true" /> Duyệt
                        </Button>
                        <Button size="sm" variant="destructive" disabled={busyId === item.id}
                          onClick={() => openReasonDialog({targetType: type, targetId: item.id, targetTitle: item.title, action: "reject"})}>
                          <X className="size-3.5" aria-hidden="true" /> Từ chối
                        </Button>
                      </>
                    )}
                    {item.moderationStatus !== "hidden" && (
                      <Button size="sm" variant="outline" disabled={busyId === item.id}
                        onClick={() => openReasonDialog({targetType: type, targetId: item.id, targetTitle: item.title, action: "hide"})}>
                        <EyeOff className="size-3.5" aria-hidden="true" /> Ẩn
                      </Button>
                    )}
                    {(item.moderationStatus === "hidden" || item.moderationStatus === "rejected") && (
                      <Button size="sm" variant="outline" loading={busyId === item.id}
                        onClick={() => void handleDirectAction(type, item.id, "restore")}>
                        <RotateCcw className="size-3.5" aria-hidden="true" /> Khôi phục
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  };

  return (
    <>
      <Tabs defaultValue="pending" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-2">
          <TabsList aria-label="Trạng thái kiểm duyệt">
            <TabsTrigger value="pending">Chờ duyệt ({pendingTotal})</TabsTrigger>
            <TabsTrigger value="recent">Đã xử lý ({recentTotal})</TabsTrigger>
          </TabsList>
          <NativeSelect aria-label="Lọc loại nội dung" className="w-full sm:w-48" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="all">Mọi loại nội dung</option>
            <option value="study_group">Nhóm học vượt</option>
            <option value="project_group">Nhóm đồ án</option>
            <option value="recruitment_post">Bài tuyển thành viên</option>
          </NativeSelect>
        </div>

        <TabsContent value="pending">{renderBundle(pending, "Không có nội dung chờ duyệt")}</TabsContent>
        <TabsContent value="recent">{renderBundle(recent, "Không có nội dung đã xử lý")}</TabsContent>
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
              Nhập lý do cho{" "}
              <span className="font-medium text-text-primary">
                {reasonDialog?.targetTitle ?? "nội dung này"}
              </span>
              . Lý do sẽ được gửi cho người tạo và lưu vào nhật ký.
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
                placeholder="Ví dụ: Thiếu thông tin học phần."
                maxLength={500}
                error={dialogErrors.length > 0}
              />
              <FieldHint>4–500 ký tự.</FieldHint>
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
