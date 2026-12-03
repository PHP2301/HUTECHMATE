"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminActionAuth } from "@/lib/auth/guards";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errResult, okResult, type ActionResult } from "@/types/actions";
import {
  buildCourseUpsertPayload,
  deduplicateValidatedCourses,
  parseRawCourseFile,
  validateAndBuildCourseImportPreview,
  type CourseImportPreviewResult,
} from "./parser";
import {
  commitCourseImportSchema,
  courseColumnMappingSchema,
  toggleCourseStudyGroupSchema,
  type CourseColumnMapping,
} from "./schemas";

const previewCourseImportInputSchema = z.object({
  fileName: z.string().trim().min(1, "Thiếu tên tệp.").max(255),
  fileType: z.enum(["csv", "xlsx"]).optional(),
  contentText: z.string().optional(),
  contentBase64: z.string().optional(),
  headers: z.array(z.string()).optional(),
  rawRows: z.array(z.record(z.string(), z.string())).optional(),
  mapping: courseColumnMappingSchema.partial().optional(),
  isDemo: z.boolean().optional().default(false),
  allowStripGradeColumns: z.boolean().optional().default(false),
});

function zodFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_form";
    map[key] = [...(map[key] ?? []), issue.message];
  }
  return map;
}

export async function previewCourseImportAction(
  rawInput: unknown,
  mappingOverride?: Partial<CourseColumnMapping>,
): Promise<ActionResult<CourseImportPreviewResult>> {
  const auth = await requireAdminActionAuth();
  if (!auth.ok) {
    return auth;
  }

  // Support both (inputObject) and (rowsArray, mappingOverride) signatures cleanly
  const normalizedInput = Array.isArray(rawInput)
    ? {
        fileName: "uploaded-courses.csv",
        fileType: "csv" as const,
        headers:
          rawInput.length > 0 && rawInput[0] && typeof rawInput[0] === "object"
            ? Object.keys(rawInput[0] as Record<string, unknown>)
            : [],
        rawRows: rawInput.map((row) => {
          const out: Record<string, string> = {};
          if (row && typeof row === "object") {
            for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
              out[k] = v === null || v === undefined ? "" : String(v);
            }
          }
          return out;
        }),
        mapping: mappingOverride,
      }
    : rawInput;

  const parsed = previewCourseImportInputSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Dữ liệu xem trước import học phần chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const input = parsed.data;
  const effectiveMapping = mappingOverride ?? input.mapping;

  try {
    if (input.contentBase64 || input.contentText !== undefined) {
      const content = input.contentBase64
        ? Buffer.from(input.contentBase64, "base64")
        : (input.contentText ?? "");

      const rawParsed = await parseRawCourseFile({
        fileName: input.fileName,
        content,
      });

      const preview = validateAndBuildCourseImportPreview({
        fileName: rawParsed.fileName,
        fileType: rawParsed.fileType,
        headers: rawParsed.headers,
        rawRows: rawParsed.rawRows,
        mappingOverride: effectiveMapping,
        isDemo: input.isDemo,
        allowStripGradeColumns: input.allowStripGradeColumns,
      });
      return okResult(preview);
    }

    const headers =
      input.headers && input.headers.length > 0
        ? input.headers
        : input.rawRows && input.rawRows[0]
          ? Object.keys(input.rawRows[0])
          : [];

    const preview = validateAndBuildCourseImportPreview({
      fileName: input.fileName,
      fileType: input.fileType ?? (input.fileName.toLowerCase().endsWith(".xlsx") ? "xlsx" : "csv"),
      headers,
      rawRows: input.rawRows ?? [],
      mappingOverride: effectiveMapping,
      isDemo: input.isDemo,
      allowStripGradeColumns: input.allowStripGradeColumns,
    });

    return okResult(preview);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể đọc tệp học phần.";
    return errResult("VALIDATION_ERROR", message);
  }
}

export async function commitCourseImportAction(rawInput: unknown): Promise<
  ActionResult<{
    batchId: string;
    totalRows: number;
    insertedCount: number;
    updatedCount: number;
    skippedCount: number;
  }>
> {
  const auth = await requireAdminActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = commitCourseImportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Dữ liệu import học phần chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const v = parsed.data;

  // Resolve target university (explicit or default HUTECH)
  let universityId = v.universityId ?? null;
  if (!universityId) {
    const { data: uniRow } = await supabase
      .from("universities")
      .select("id")
      .eq("is_active", true)
      .order("code", { ascending: true })
      .limit(1)
      .maybeSingle();
    universityId = (uniRow as { id: string } | null)?.id ?? null;
  }

  if (!universityId) {
    return errResult("CONFIGURATION_ERROR", "Không tìm thấy trường đại học tham chiếu để import.");
  }

  const normalizedRows = deduplicateValidatedCourses(
    v.rows.map((row) => ({
      ...row,
      isDemo: row.isDemo || v.isDemo,
    })),
  );
  const skippedCount = v.rows.length - normalizedRows.length;
  const upsertPayload = buildCourseUpsertPayload(universityId, normalizedRows);
  const codes = upsertPayload.map((item) => item.code);

  const { data: existingRows, error: existingErr } = await supabase
    .from("courses")
    .select("code")
    .eq("university_id", universityId)
    .in("code", codes);

  if (existingErr) {
    return errResult("INTERNAL_ERROR", "Không thể kiểm tra danh mục học phần hiện có.");
  }

  const existingCodeSet = new Set(
    ((existingRows ?? []) as Array<{ code: string }>).map((r) => r.code.toUpperCase()),
  );
  const updatedCount = codes.filter((code) => existingCodeSet.has(code)).length;
  const insertedCount = codes.length - updatedCount;

  const { error: upsertError } = await supabase
    .from("courses")
    .upsert(upsertPayload, { onConflict: "university_id,code" });

  if (upsertError) {
    return errResult("INTERNAL_ERROR", `Không thể lưu danh mục học phần: ${upsertError.message}`);
  }

  const { data: batchData, error: batchError } = await supabase
    .from("import_batches")
    .insert({
      uploaded_by: auth.data.userId,
      university_id: universityId,
      file_name: sanitizePlainText(v.fileName, 255),
      file_type: v.fileType,
      total_rows: v.rows.length,
      inserted_count: insertedCount,
      updated_count: updatedCount,
      skipped_count: skippedCount,
      error_count: 0,
      notes: v.notes ? sanitizePlainText(v.notes, 500) : null,
    })
    .select("id")
    .single();

  if (batchError || !batchData) {
    return errResult("INTERNAL_ERROR", "Đã cập nhật học phần nhưng không ghi được nhật ký batch import.");
  }

  revalidatePath("/courses");
  revalidatePath("/study-groups");
  revalidatePath("/admin/courses");

  return okResult({
    batchId: (batchData as { id: string }).id,
    totalRows: v.rows.length,
    insertedCount,
    updatedCount,
    skippedCount,
  });
}

export async function toggleCourseStudyGroupAction(
  rawInput: unknown,
): Promise<ActionResult<{ courseId: string; allowStudyGroup: boolean }>> {
  const auth = await requireAdminActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = toggleCourseStudyGroupSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin cập nhật học phần chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { courseId, allow } = parsed.data;
  const { data: updated, error } = await supabase
    .from("courses")
    .update({ allow_study_group: allow })
    .eq("id", courseId)
    .select("id, code, allow_study_group")
    .maybeSingle();

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể cập nhật trạng thái mở nhóm học vượt cho học phần.");
  }
  if (!updated) {
    return errResult("NOT_FOUND", "Không tìm thấy học phần.");
  }

  await supabase.from("moderation_logs").insert({
    actor_id: auth.data.userId,
    target_type: "course",
    target_id: courseId,
    action: "update_policy",
    reason: allow
      ? "Cho phép sinh viên tạo nhóm học vượt"
      : "Tắt quyền tạo nhóm học vượt cho học phần",
  });

  revalidatePath("/courses");
  revalidatePath(`/courses/${courseId}`);
  revalidatePath("/study-groups");
  revalidatePath("/admin/courses");

  return okResult({
    courseId,
    allowStudyGroup: (updated as { allow_study_group: boolean }).allow_study_group,
  });
}
