"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Flag, Lock, ShieldCheck } from "lucide-react";
import { ModerationLog, TARGET_TYPE_LABELS } from "./moderation-log";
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
import { NativeSelect } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusPill } from "@/components/shared/status-pill";
import type { AdminReportItem, ModerationLogItem } from "@/features/admin/queries";
import { resolveReportAction } from "@/features/moderation/actions";
import { formatRelativeTimeVi } from "@/lib/utils/format";

export interface AdminReportsManagerProps {
  reports: AdminReportItem[];
  logs: ModerationLogItem[];
}

function renderEvidenceSnapshot(snapshot: Record<string, unknown>, targetType: string) {
  const entries = Object.entries(snapshot).filter(
    ([, val]) => val !== null && val !== undefined && String(val).trim().length > 0,
  );
  if (entries.length === 0) {
    return null;
  }

  if (targetType === "message") {
    const sender = typeof snapshot.senderDisplayName === "string" ? snapshot.senderDisplayName : "Sinh viên";
    const excerpt = typeof snapshot.bodyExcerpt === "string" ? snapshot.bodyExcerpt : "";
    const createdAt = typeof snapshot.createdAt === "string" ? snapshot.createdAt : "";

    return (
      <div className="rounded-lg border border-border bg-bg p-3 text-xs space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-text-secondary">
          <span>
            Trích đoạn của <span className="font-semibold text-text-primary">{sender}</span>
          </span>
          {createdAt && <span>{formatRelativeTimeVi(createdAt)}</span>}
        </div>
        <p className="text-sm text-text-primary break-words whitespace-pre-wrap">{excerpt}</p>
      </div>
    );
  }

  const titleOrName =
    typeof snapshot.title === "string"
      ? snapshot.title
      : typeof snapshot.displayName === "string"
        ? snapshot.displayName
        : null;

  if (titleOrName) {
    return (
      <div className="rounded-lg border border-border bg-bg p-3 text-xs text-text-secondary">
        Đối tượng: <span className="font-medium text-text-primary">{titleOrName}</span>
      </div>
    );
  }

  return null;
}

export function AdminReportsManager({ reports, logs }: AdminReportsManagerProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [statusFilter, setStatusFilter] = React.useState("all");
  const [selectedReport, setSelectedReport] = React.useState<AdminReportItem | null>(null);
  const [resolutionStatus, setResolutionStatus] = React.useState<
    "reviewing" | "resolved" | "dismissed"
  >("resolved");
  const [note, setNote] = React.useState("");
  const [dialogErrors, setDialogErrors] = React.useState<string[]>([]);
  const [focusTrigger, setFocusTrigger] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);

  const filteredReports = React.useMemo(() => {
    if (statusFilter === "all") return reports;
    return reports.filter((r) => r.status === statusFilter);
  }, [reports, statusFilter]);

  const openResolveDialog = (report: AdminReportItem) => {
    setSelectedReport(report);
    setResolutionStatus(report.status === "pending" ? "resolved" : (report.status as "reviewing" | "resolved" | "dismissed"));
    setNote(report.resolutionNote ?? "");
    setDialogErrors([]);
  };

  const handleResolveSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedReport) return;

    const trimmed = note.trim();
    if (trimmed.length < 4) {
      setDialogErrors(["Ghi chú xử lý phải có ít nhất 4 ký tự."]);
      setFocusTrigger((n) => n + 1);
      return;
    }

    setSubmitting(true);
    setDialogErrors([]);
    try {
      const res = await resolveReportAction({
        reportId: selectedReport.id,
        status: resolutionStatus,
        note: trimmed,
      });
      if (!res.ok) {
        const fieldMsgs = res.error.fieldErrors?.note ?? [];
        setDialogErrors(fieldMsgs.length > 0 ? fieldMsgs : [res.error.message]);
        setFocusTrigger((n) => n + 1);
        return;
      }
      toast({
        title: "Đã cập nhật xử lý báo cáo",
        description: "Trạng thái báo cáo, nhật ký kiểm duyệt và thông báo cho người gửi đã được cập nhật.",
        variant: "success",
      });
      setSelectedReport(null);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Tabs defaultValue="reports" className="space-y-4">
        <TabsList aria-label="Báo cáo và nhật ký">
          <TabsTrigger value="reports">
            <Flag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Báo cáo ({reports.length})</span>
          </TabsTrigger>
          <TabsTrigger value="logs">
            <ClipboardList className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Nhật ký ({logs.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reports" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-2.5">
            <p className="flex items-center gap-2 text-xs text-text-secondary">
              <Lock className="size-4 shrink-0 text-primary" aria-hidden="true" />
              Chỉ hiển thị trích đoạn tin nhắn đính kèm.
            </p>
            <div className="w-full sm:w-52">
              <NativeSelect
                aria-label="Lọc theo trạng thái báo cáo"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="pending">Chờ xử lý</option>
                <option value="reviewing">Đang xem xét</option>
                <option value="resolved">Đã xử lý</option>
                <option value="dismissed">Đã bác bỏ</option>
              </NativeSelect>
            </div>
          </div>

          {filteredReports.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="Không có báo cáo vi phạm nào"
            />
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {filteredReports.map((report) => (
                <article key={report.id} className="grid items-start gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="min-w-0 space-y-2">
                    <h2 className="wrap-break-word text-base font-semibold">{report.reason}</h2>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline">{TARGET_TYPE_LABELS[report.targetType] ?? report.targetType}</Badge>
                      <StatusPill status={report.status} />
                      <time dateTime={report.createdAt} className="text-xs text-text-secondary">
                        {formatRelativeTimeVi(report.createdAt)}
                      </time>
                    </div>
                    <p className="text-xs text-text-secondary">Người báo cáo: {report.reporterName}</p>
                    {report.details && (
                      <p className="whitespace-pre-wrap wrap-break-word text-sm">{report.details}</p>
                    )}
                    {renderEvidenceSnapshot(report.evidenceSnapshot, report.targetType)}
                    {report.resolutionNote && (
                      <p className="wrap-break-word rounded-lg bg-[#F0FDF4] p-2.5 text-xs text-[#166534]">
                        <strong>Kết quả:</strong> {report.resolutionNote}
                      </p>
                    )}
                    <details className="text-xs text-text-secondary">
                      <summary className="w-fit cursor-pointer rounded py-1">Mã đối tượng</summary>
                      <p className="wrap-anywhere font-mono">{report.targetId}</p>
                    </details>
                  </div>
                  <Button
                    size="sm"
                    variant={report.status === "pending" ? "primary" : "outline"}
                    className="justify-self-start"
                    onClick={() => openResolveDialog(report)}
                  >
                    {report.status === "pending" || report.status === "reviewing" ? "Xử lý" : "Cập nhật kết quả"}
                  </Button>
                </article>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle>Nhật ký kiểm duyệt</CardTitle>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <EmptyState
                  icon={ClipboardList}
                  title="Chưa có nhật ký kiểm duyệt"
                />
              ) : (
                <ModerationLog items={logs} />
              )}
            </CardContent>
          </Card>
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
              Kết quả được lưu vào nhật ký và gửi cho người báo cáo.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleResolveSubmit} className="mt-4 space-y-4">
            <ErrorSummary errors={dialogErrors} focusTrigger={focusTrigger} />

            <Field id="report-resolution-status">
              <FieldLabel required>Trạng thái xử lý</FieldLabel>
              <NativeSelect
                id="report-resolution-status"
                value={resolutionStatus}
                onChange={(e) =>
                  setResolutionStatus(e.target.value as "reviewing" | "resolved" | "dismissed")
                }
              >
                <option value="reviewing">Đang xem xét</option>
                <option value="resolved">Đã xử lý</option>
                <option value="dismissed">Bác bỏ báo cáo</option>
              </NativeSelect>
            </Field>

            <Field id="report-resolution-note">
              <FieldLabel required>Ghi chú xử lý</FieldLabel>
              <Textarea
                id="report-resolution-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ví dụ: Đã kiểm tra và ẩn nội dung vi phạm hoặc bác bỏ vì không đủ căn cứ."
                maxLength={500}
                error={dialogErrors.length > 0}
              />
              <FieldHint>Tối thiểu 4 ký tự, tối đa 500 ký tự.</FieldHint>
              <FieldError>{dialogErrors[0]}</FieldError>
            </Field>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setSelectedReport(null)}
                disabled={submitting}
              >
                Hủy
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                Lưu kết quả
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
