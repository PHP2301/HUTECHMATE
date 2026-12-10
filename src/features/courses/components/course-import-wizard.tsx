"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ErrorSummary, Field, FieldHint, FieldLabel } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import {
  commitCourseImportAction,
  previewCourseImportAction,
} from "@/features/courses/actions";
import type { CourseImportPreviewResult } from "@/features/courses/parser";
import type { CourseColumnMapping } from "@/features/courses/schemas";

export interface CourseImportWizardProps {
  universities?: Array<{ id: string; code: string; name: string }>;
  onImportSuccess?: () => void;
}

const MAX_CLIENT_BYTES = 5 * 1024 * 1024;

const STEP_LABELS = [
  "1. Tải tệp",
  "2. Kiểm tra tệp",
  "3. Đọc tiêu đề",
  "4. Ánh xạ cột",
  "5. Kiểm tra cột điểm",
  "6. Xem trước & lỗi",
  "7. Xác nhận UPSERT",
  "8. Kết quả",
] as const;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function CourseImportWizard({
  universities = [],
  onImportSuccess,
}: CourseImportWizardProps) {
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [step, setStep] = React.useState<number>(1);
  const [fileName, setFileName] = React.useState<string>("");
  const [fileSize, setFileSize] = React.useState<number>(0);
  const [contentBase64, setContentBase64] = React.useState<string>("");
  const [universityId, setUniversityId] = React.useState<string>(
    universities[0]?.id ?? "",
  );
  const [isDemo, setIsDemo] = React.useState<boolean>(false);
  const [allowStripGradeColumns, setAllowStripGradeColumns] =
    React.useState<boolean>(false);
  const [mapping, setMapping] = React.useState<CourseColumnMapping>({
    code: "",
    name: "",
    credits: "",
    recommendedSemester: null,
    curriculumVersion: null,
    category: null,
    note: null,
  });

  const [preview, setPreview] = React.useState<CourseImportPreviewResult | null>(
    null,
  );
  const [commitResult, setCommitResult] = React.useState<{
    batchId: string;
    totalRows: number;
    insertedCount: number;
    updatedCount: number;
    skippedCount: number;
  } | null>(null);
  const [errors, setErrors] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState<boolean>(false);

  const runPreview = async (
    nextBase64: string,
    nextName: string,
    overrideMapping?: Partial<CourseColumnMapping>,
    nextDemo = isDemo,
    nextAllowStrip = allowStripGradeColumns,
  ) => {
    setLoading(true);
    setErrors([]);
    try {
      const res = await previewCourseImportAction({
        fileName: nextName,
        contentBase64: nextBase64,
        mapping: overrideMapping,
        isDemo: nextDemo,
        allowStripGradeColumns: nextAllowStrip,
      });

      if (!res.ok) {
        setErrors([res.error.message]);
        return;
      }

      setPreview(res.data);
      setMapping(res.data.mapping);
      setStep(res.data.rejectedGradeColumns.length > 0 ? 5 : 6);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrors([]);
    setCommitResult(null);

    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (ext !== "csv" && ext !== "xlsx") {
      setErrors(["Chỉ hỗ trợ tệp định dạng .csv hoặc .xlsx."]);
      setStep(2);
      return;
    }

    if (file.size <= 0 || file.size > MAX_CLIENT_BYTES) {
      setErrors([
        "Kích thước tệp không hợp lệ hoặc vượt quá giới hạn tối đa 5MB.",
      ]);
      setStep(2);
      return;
    }

    const buffer = await file.arrayBuffer();
    const base64 = arrayBufferToBase64(buffer);
    setFileName(file.name);
    setFileSize(file.size);
    setContentBase64(base64);
    setStep(3);

    await runPreview(base64, file.name);
  };

  const handleReapplyMapping = async () => {
    if (!contentBase64 || !fileName) return;
    await runPreview(contentBase64, fileName, mapping, isDemo, allowStripGradeColumns);
  };

  const handleCommit = async () => {
    if (!preview || !preview.canCommit) return;
    setLoading(true);
    setErrors([]);
    try {
      const res = await commitCourseImportAction({
        ...(universityId ? { universityId } : {}),
        fileName: preview.fileName,
        fileType: preview.fileType,
        isDemo,
        notes: isDemo ? "[DEMO] Import qua Admin Wizard" : "Import qua Admin Wizard",
        rows: preview.validRows,
      });

      if (!res.ok) {
        setErrors([res.error.message]);
        return;
      }

      setCommitResult(res.data);
      setStep(8);
      toast({
        title: "Import danh mục học phần thành công",
        description: `Đã thêm mới ${res.data.insertedCount} và cập nhật ${res.data.updatedCount} học phần.`,
        variant: "success",
      });
      onImportSuccess?.();
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setFileName("");
    setFileSize(0);
    setContentBase64("");
    setPreview(null);
    setCommitResult(null);
    setErrors([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const mappingFields: Array<{
    key: keyof CourseColumnMapping;
    label: string;
    required: boolean;
  }> = [
    { key: "code", label: "Mã học phần (code)", required: true },
    { key: "name", label: "Tên học phần (name)", required: true },
    { key: "credits", label: "Số tín chỉ (credits)", required: true },
    {
      key: "recommendedSemester",
      label: "Học kỳ gợi ý (recommended_semester)",
      required: false,
    },
    {
      key: "curriculumVersion",
      label: "Phiên bản CTĐT (curriculum_version)",
      required: false,
    },
    { key: "category", label: "Nhóm học phần (category)", required: false },
    { key: "note", label: "Ghi chú (note)", required: false },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {STEP_LABELS.map((label, idx) => {
          const stepNumber = idx + 1;
          const isCurrent = step === stepNumber;
          const isDone = step > stepNumber;
          return (
            <div
              key={label}
              className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                isCurrent
                  ? "border-[#BE185D] bg-[#FCE7F3] text-[#9D174D]"
                  : isDone
                    ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                    : "border-[#F3DCE6] bg-[#FFFFFF] text-[#6B5B65]"
              }`}
            >
              {label}
            </div>
          );
        })}
      </div>

      <ErrorSummary errors={errors} focusTrigger={errors.length} />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Trình hướng dẫn Import Danh mục Học phần (8 bước)</CardTitle>
              <CardDescription>
                Hỗ trợ tệp CSV (UTF-8 BOM) và Excel (.xlsx) tối đa 5MB. Hỗ trợ học phần 0 tín chỉ và tự động từ chối dữ liệu điểm cá nhân.
              </CardDescription>
            </div>
            {fileName && (
              <Badge variant="outline" className="font-mono">
                {fileName} ({Math.max(1, Math.round(fileSize / 1024))} KB)
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {universities.length > 0 && (
              <Field id="import-university">
                <FieldLabel>Trường đại học áp dụng</FieldLabel>
                <NativeSelect
                  id="import-university"
                  value={universityId}
                  onChange={(e) => setUniversityId(e.target.value)}
                >
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.code} — {u.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            )}

            <Field id="import-file">
              <FieldLabel required>Chọn tệp học phần (.csv hoặc .xlsx)</FieldLabel>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  id="import-file"
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={handleFileChange}
                  className="block w-full max-w-sm rounded-lg border border-[#F3DCE6] bg-[#FFFFFF] px-3 py-2 text-sm text-[#1F1219] file:mr-3 file:rounded-md file:border-0 file:bg-[#FCE7F3] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#9D174D] hover:file:bg-[#FCE7F3] cursor-pointer"
                />
                {preview && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleReset}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chọn tệp khác</span>
                  </Button>
                )}
              </div>
              <FieldHint>
                Cột chuẩn: code, name, credits, recommended_semester, curriculum_version, category, note.
              </FieldHint>
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-6 rounded-lg border border-[#F3DCE6] bg-[#FDF8FA] p-3.5">
            <label className="inline-flex items-center gap-2 text-sm text-[#1F1219] cursor-pointer">
              <Checkbox
                checked={isDemo}
                onCheckedChange={(checked) => setIsDemo(Boolean(checked))}
              />
              <span>Đánh dấu dữ liệu mẫu kiểm thử (is_demo = true)</span>
            </label>

            <label className="inline-flex items-center gap-2 text-sm text-[#1F1219] cursor-pointer">
              <Checkbox
                checked={allowStripGradeColumns}
                onCheckedChange={(checked) =>
                  setAllowStripGradeColumns(Boolean(checked))
                }
              />
              <span>Tự động loại bỏ cột điểm cá nhân nếu phát hiện</span>
            </label>
          </div>

          {preview && (
            <>
              <div className="space-y-3 rounded-xl border border-[#F3DCE6] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1F1219]">
                    Bước 4: Ánh xạ cột dữ liệu
                  </h3>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={loading}
                    onClick={handleReapplyMapping}
                  >
                    Áp dụng lại ánh xạ
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {mappingFields.map((field) => (
                    <Field key={field.key} id={`map-${field.key}`}>
                      <FieldLabel required={field.required}>{field.label}</FieldLabel>
                      <NativeSelect
                        id={`map-${field.key}`}
                        value={mapping[field.key] ?? ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMapping((prev) => ({
                            ...prev,
                            [field.key]: field.required ? val : val || null,
                          }));
                        }}
                      >
                        <option value="">
                          {field.required ? "-- Chọn cột --" : "-- Không ánh xạ --"}
                        </option>
                        {preview.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </NativeSelect>
                    </Field>
                  ))}
                </div>
              </div>

              {preview.rejectedGradeColumns.length > 0 && (
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="font-semibold">
                        Bước 5: Phát hiện cột dữ liệu điểm/cá nhân ({preview.rejectedGradeColumns.join(", ")})
                      </p>
                      <p className="text-xs leading-relaxed">
                        UniMate không lưu bảng điểm hay GPA cá nhân vào danh mục học phần công khai. Hãy gỡ bỏ cột này khỏi tệp hoặc bật tùy chọn tự động loại bỏ cột điểm rồi bấm &quot;Áp dụng lại ánh xạ&quot;.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-[#F3DCE6] bg-[#FFFFFF] p-3">
                  <p className="text-xs text-[#6B5B65]">Học phần hợp lệ</p>
                  <p className="mt-1 text-xl font-semibold text-[#1F1219]">
                    {preview.validRows.length} / {preview.totalDataRows}
                  </p>
                </div>
                <div className="rounded-lg border border-[#F3DCE6] bg-[#FFFFFF] p-3">
                  <p className="text-xs text-[#6B5B65]">Tổng tín chỉ</p>
                  <p className="mt-1 text-xl font-semibold text-[#1F1219]">
                    {preview.summary.totalCredits}
                  </p>
                </div>
                <div className="rounded-lg border border-[#F3DCE6] bg-[#FFFFFF] p-3">
                  <p className="text-xs text-[#6B5B65]">TC không tính GDTC & GDQP</p>
                  <p className="mt-1 text-xl font-semibold text-[#1F1219]">
                    {preview.summary.creditsWithoutPeAndDefense}
                  </p>
                </div>
                <div className="rounded-lg border border-[#F3DCE6] bg-[#FFFFFF] p-3">
                  <p className="text-xs text-[#6B5B65]">Dòng lỗi / Trùng mã</p>
                  <p className="mt-1 text-xl font-semibold text-[#DC2626]">
                    {preview.invalidRows.length} / {preview.duplicateCodes.length}
                  </p>
                </div>
              </div>

              {preview.invalidRows.length > 0 && (
                <div className="space-y-2 rounded-xl border border-[#FCA5A5] bg-[#FFEDEA] p-4">
                  <p className="text-sm font-semibold text-[#991B1B]">
                    Danh sách dòng không hợp lệ ({preview.invalidRows.length})
                  </p>
                  <div className="max-h-52 overflow-y-auto space-y-1.5 text-xs text-[#991B1B]">
                    {preview.invalidRows.map((inv) => (
                      <div
                        key={`${inv.rowNumber}-${inv.rawCode}`}
                        className="rounded border border-[#FCA5A5] bg-[#FFFFFF] px-3 py-2"
                      >
                        <span className="font-semibold">
                          Dòng {inv.rowNumber} ({inv.rawCode || "Thiếu mã"}):
                        </span>{" "}
                        {inv.reasons.join("; ")}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {preview.validRows.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#1F1219]">
                    Bước 6: Xem trước danh mục sẽ UPSERT ({preview.validRows.length} học phần)
                  </p>
                  <div className="max-h-72 overflow-x-auto overflow-y-auto rounded-xl border border-[#F3DCE6]">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-[#FDF8FA] text-[#6B5B65]">
                        <tr className="border-b border-[#F3DCE6]">
                          <th className="px-3 py-2.5 font-semibold">Mã HP</th>
                          <th className="px-3 py-2.5 font-semibold">Tên học phần</th>
                          <th className="px-3 py-2.5 font-semibold">TC</th>
                          <th className="px-3 py-2.5 font-semibold">Nhóm</th>
                          <th className="px-3 py-2.5 font-semibold">Học vượt</th>
                          <th className="px-3 py-2.5 font-semibold">Gắn đồ án</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3DCE6] bg-[#FFFFFF]">
                        {preview.validRows.slice(0, 60).map((row) => (
                          <tr key={row.code}>
                            <td className="px-3 py-2 font-mono font-semibold text-[#1F1219]">
                              {row.code}
                            </td>
                            <td className="px-3 py-2 text-[#1F1219]">{row.name}</td>
                            <td className="px-3 py-2 text-[#1F1219]">{row.credits}</td>
                            <td className="px-3 py-2 text-[#6B5B65]">{row.category}</td>
                            <td className="px-3 py-2">
                              <Badge variant={row.allowStudyGroup ? "success" : "secondary"}>
                                {row.allowStudyGroup ? "Cho phép" : "Tắt mặc định"}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 text-[#6B5B65]">
                              {row.linkedProjectType ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {commitResult && (
            <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-sm text-[#166534]">
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Bước 8: Hoàn tất import danh mục học phần
                  </p>
                  <p className="text-xs">
                    Tổng dòng: {commitResult.totalRows} · Thêm mới:{" "}
                    {commitResult.insertedCount} · Cập nhật:{" "}
                    {commitResult.updatedCount} · Bỏ qua trùng:{" "}
                    {commitResult.skippedCount}
                  </p>
                  <div className="pt-2">
                    <Button asChild variant="outline" size="sm">
                      <Link href="/courses">Xem danh mục học phần</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3DCE6] pt-4">
          <div className="flex items-center gap-2 text-xs text-[#6B5B65]">
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>UPSERT idempotent theo (university_id, code)</span>
          </div>
          <Button
            type="button"
            variant="primary"
            disabled={!preview?.canCommit || loading}
            loading={loading}
            onClick={handleCommit}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Bước 7: Xác nhận Import vào hệ thống</span>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
