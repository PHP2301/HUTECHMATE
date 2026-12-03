"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Flag, Lock, ShieldCheck } from "lucide-react";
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

const TARGET_TYPE_LABELS: Record<string, string> = {
  study_group: "Nhóm học vượt",
  project_group: "Nhóm đồ án",
  recruitment_post: "Bài tuyển thành viên",
  profile: "Hồ sơ người dùng",
  message: "Tin nhắn (chỉ bản chụp báo cáo)",
  course: "Học phần",
  skill: "Kỹ năng",
  report: "Báo cáo vi phạm",
};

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
      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[#64748B]">
          <span>
            Trích đoạn tin nhắn từ <span className="font-semibold text-[#0F172A]">{sender}</span>
          </span>
          {createdAt && <span>{formatRelativeTimeVi(createdAt)}</span>}
        </div>
        <p className="text-sm text-[#0F172A] break-words whitespace-pre-wrap">{excerpt}</p>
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
      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
        Đối tượng bị báo cáo: <span className="font-medium text-[#0F172A]">{titleOrName}</span>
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
      <div className="flex items-start gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-xs text-[#1E3A8A]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" strokeWidth={1.75} aria-hidden="true" />
        <p className="leading-relaxed">
          Bảo vệ quyền riêng tư: Quản trị viên không có quyền đọc toàn bộ tin nhắn riêng tư của sinh viên, chỉ xem đúng trích đoạn được người dùng đính kèm trong báo cáo vi phạm (`evidence_snapshot`).
        </p>
      </div>

      <Tabs defaultValue="reports" className="space-y-4">
        <TabsList>
          <TabsTrigger value="reports">
            <Flag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Báo cáo vi phạm ({reports.length})</span>
          </TabsTrigger>
          <TabsTrigger value="logs">
            <ClipboardList className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Nhật ký kiểm duyệt ({logs.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reports" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#64748B]">
              Hiển thị {filteredReports.length} báo cáo.
            </p>
            <div className="w-full sm:w-64">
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
              description="Các báo cáo do sinh viên gửi sẽ hiển thị tại đây để Quản trị viên xem xét."
            />
          ) : (
            <div className="space-y-3">
              {filteredReports.map((report) => (
                <Card key={report.id}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">
                          {TARGET_TYPE_LABELS[report.targetType] ?? report.targetType}
                        </Badge>
                        <StatusPill status={report.status} />
                      </div>
                      <span className="text-xs text-[#64748B]">
                        {formatRelativeTimeVi(report.createdAt)}
                      </span>
                    </div>
                    <CardTitle className="text-base break-words">{report.reason}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-xs text-[#64748B]">
                      Người báo cáo:{" "}
                      <span className="font-medium text-[#0F172A]">{report.reporterName}</span> ·
                      Mã đối tượng: <span className="font-mono">{report.targetId}</span>
                    </p>

                    {report.details && (
                      <p className="text-xs leading-relaxed text-[#0F172A] break-words">
                        Chi tiết: {report.details}
                      </p>
                    )}

                    {renderEvidenceSnapshot(report.evidenceSnapshot, report.targetType)}

                    {report.resolutionNote && (
                      <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs text-[#166534]">
                        <span className="font-semibold">Ghi chú xử lý:</span> {report.resolutionNote}
                      </div>
                    )}

                    <div className="pt-1">
                      <Button
                        size="sm"
                        variant={report.status === "pending" ? "primary" : "outline"}
                        onClick={() => openResolveDialog(report)}
                      >
                        {report.status === "pending" || report.status === "reviewing"
                          ? "Xử lý báo cáo"
                          : "Cập nhật kết quả"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle>Nhật ký kiểm duyệt hệ thống</CardTitle>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <EmptyState
                  icon={ClipboardList}
                  title="Chưa có nhật ký kiểm duyệt"
                  description="Mọi thao tác duyệt, từ chối, ẩn nội dung, khóa tài khoản hoặc xử lý báo cáo sẽ được ghi lại tại đây."
                />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Quản trị viên</th>
                        <th className="px-4 py-3 font-semibold">Hành động</th>
                        <th className="px-4 py-3 font-semibold">Loại đối tượng</th>
                        <th className="px-4 py-3 font-semibold">Lý do / Ghi chú</th>
                        <th className="px-4 py-3 font-semibold">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                      {logs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-4 py-3 font-medium text-[#0F172A]">
                            {log.actorName}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="outline">{log.action}</Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748B]">
                            {TARGET_TYPE_LABELS[log.targetType] ?? log.targetType}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#0F172A] max-w-xs break-words">
                            {log.reason ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748B]">
                            {formatRelativeTimeVi(log.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
              Chọn trạng thái xử lý và nhập ghi chú bắt buộc. Hệ thống sẽ ghi nhận nhật ký kiểm duyệt và phản hồi tới người báo cáo khi hoàn tất.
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
