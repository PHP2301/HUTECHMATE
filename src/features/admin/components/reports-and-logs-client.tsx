"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Flag, History } from "lucide-react";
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
import { ErrorSummary, Field, FieldError, FieldLabel } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusPill } from "@/components/shared/status-pill";
import type { AdminReportItem, ModerationLogItem } from "@/features/admin/queries";
import { resolveReportAction } from "@/features/moderation/actions";
import { formatRelativeTimeVi } from "@/lib/utils/format";

export interface ReportsAndLogsClientProps {
  reports: AdminReportItem[];
  logs: ModerationLogItem[];
}

const TARGET_TYPE_LABELS: Record<string, string> = {
  study_group: "Nhóm học vượt",
  project_group: "Nhóm đồ án",
  recruitment_post: "Bài tuyển thành viên",
  profile: "Hồ sơ người dùng",
  message: "Tin nhắn (trích đoạn)",
  report: "Báo cáo vi phạm",
  course: "Học phần",
  skill: "Kỹ năng",
};

export function ReportsAndLogsClient({
  reports,
  logs,
}: ReportsAndLogsClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [selectedReport, setSelectedReport] = React.useState<AdminReportItem | null>(null);
  const [statusValue, setStatusValue] = React.useState<"reviewing" | "resolved" | "dismissed">(
    "resolved",
  );
  const [note, setNote] = React.useState("");
  const [errors, setErrors] = React.useState<string[]>([]);
  const [submitCount, setSubmitCount] = React.useState(0);
  const [busy, setBusy] = React.useState(false);

  const openResolveModal = (report: AdminReportItem) => {
    setSelectedReport(report);
    setStatusValue("resolved");
    setNote(report.resolutionNote ?? "");
    setErrors([]);
    setSubmitCount(0);
  };

  const handleResolveSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedReport) return;
    setSubmitCount((c) => c + 1);

    if (note.trim().length < 4) {
      setErrors(["Ghi chú xử lý phải có ít nhất 4 ký tự."]);
      return;
    }

    setBusy(true);
    setErrors([]);
    try {
      const res = await resolveReportAction({
        reportId: selectedReport.id,
        status: statusValue,
        note: note.trim(),
      });
      if (!res.ok) {
        setErrors([res.error.message]);
        return;
      }
      toast({
        title: "Đã cập nhật báo cáo",
        description: "Trạng thái báo cáo và nhật ký kiểm duyệt đã được lưu.",
        variant: "success",
      });
      setSelectedReport(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Tabs defaultValue="reports">
        <TabsList>
          <TabsTrigger value="reports">
            <Flag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Báo cáo vi phạm ({reports.length})</span>
          </TabsTrigger>
          <TabsTrigger value="logs">
            <History className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Nhật ký kiểm duyệt ({logs.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reports" className="space-y-3">
          {reports.length === 0 ? (
            <EmptyState
              icon={Flag}
              title="Chưa có báo cáo vi phạm nào"
              description="Các báo cáo từ sinh viên về nhóm, bài đăng hoặc tin nhắn sẽ xuất hiện tại đây."
            />
          ) : (
            reports.map((rep) => {
              const snapshot = rep.evidenceSnapshot;
              const excerpt =
                typeof snapshot.bodyExcerpt === "string" ? snapshot.bodyExcerpt : null;
              const snapshotTitle =
                typeof snapshot.title === "string"
                  ? snapshot.title
                  : typeof snapshot.displayName === "string"
                    ? snapshot.displayName
                    : null;

              return (
                <Card key={rep.id}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">
                            {TARGET_TYPE_LABELS[rep.targetType] ?? rep.targetType}
                          </Badge>
                          <StatusPill status={rep.status} />
                        </div>
                        <CardTitle className="text-base">{rep.reason}</CardTitle>
                        <p className="text-xs text-text-secondary">
                          Người báo cáo: {rep.reporterName} · {formatRelativeTimeVi(rep.createdAt)}
                        </p>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openResolveModal(rep)}
                      >
                        Xử lý báo cáo
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2.5 pt-0">
                    {rep.details && (
                      <p className="text-sm text-text-primary whitespace-pre-wrap">{rep.details}</p>
                    )}

                    {(excerpt || snapshotTitle) && (
                      <div className="rounded-lg border border-border bg-bg p-3 text-xs text-text-primary">
                        <p className="font-semibold text-text-secondary">
                          Bằng chứng giới hạn (Snapshot):
                        </p>
                        {excerpt && <p className="mt-1 whitespace-pre-wrap">{excerpt}</p>}
                        {snapshotTitle && <p className="mt-1">{snapshotTitle}</p>}
                      </div>
                    )}

                    {rep.resolutionNote && (
                      <p className="text-xs text-[#15803D]">
                        Ghi chú xử lý: {rep.resolutionNote}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="logs" className="space-y-2.5">
          {logs.length === 0 ? (
            <EmptyState
              icon={History}
              title="Chưa có nhật ký kiểm duyệt"
              description="Mọi thao tác duyệt, từ chối, ẩn, khóa tài khoản hoặc xử lý báo cáo sẽ được ghi lại tại đây."
            />
          ) : (
            <Card>
              <CardContent className="divide-y divide-border p-4">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-text-primary">
                        {log.actorName} ·{" "}
                        <span className="font-mono text-xs text-primary">{log.action}</span> ·{" "}
                        <span className="text-xs text-text-secondary">
                          {TARGET_TYPE_LABELS[log.targetType] ?? log.targetType}
                        </span>
                      </p>
                      {log.reason && (
                        <p className="text-xs text-text-secondary">{log.reason}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs text-text-secondary">
                      {formatRelativeTimeVi(log.createdAt)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(selectedReport)}
        onOpenChange={(open) => {
          if (!open) setSelectedReport(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xử lý báo cáo vi phạm</DialogTitle>
            <DialogDescription>
              Lý do báo cáo: &ldquo;{selectedReport?.reason}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResolveSubmit} className="mt-4 space-y-4">
            <ErrorSummary errors={errors} focusTrigger={submitCount} />
            <Field id="report-status">
              <FieldLabel required>Trạng thái mới</FieldLabel>
              <NativeSelect
                id="report-status"
                value={statusValue}
                onChange={(e) =>
                  setStatusValue(e.target.value as "reviewing" | "resolved" | "dismissed")
                }
              >
                <option value="reviewing">Đang xem xét</option>
                <option value="resolved">Đã xử lý</option>
                <option value="dismissed">Bỏ qua (không vi phạm)</option>
              </NativeSelect>
            </Field>
            <Field id="report-note">
              <FieldLabel required>Ghi chú xử lý</FieldLabel>
              <Textarea
                id="report-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi rõ kết luận hoặc hành động đã áp dụng..."
                maxLength={500}
                error={errors.length > 0}
              />
              <FieldError>{errors[0]}</FieldError>
            </Field>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSelectedReport(null)}>
                Hủy
              </Button>
              <Button type="submit" variant="primary" loading={busy}>
                Lưu kết quả xử lý
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
