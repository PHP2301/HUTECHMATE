import { z } from "zod";
import { normalizeVietnameseText } from "@/lib/security/vietnamese";
import type { CourseCategory } from "@/types/database";

export const COURSE_CATEGORIES: readonly CourseCategory[] = [
  "general",
  "core",
  "elective",
  "project",
  "internship",
  "physical_education",
  "national_defense",
] as const;

export const courseCategorySchema = z.enum(COURSE_CATEGORIES, {
  error: "Loại học phần không hợp lệ.",
});

export const courseFilterSchema = z.object({
  query: z.string().trim().max(100, "Từ khóa tối đa 100 ký tự.").optional().default(""),
  credits: z
    .union([
      z.literal("all"),
      z.undefined(),
      z.null(),
      z.literal(""),
      z.coerce
        .number()
        .int("Số tín chỉ phải là số nguyên.")
        .min(0, "Số tín chỉ tối thiểu là 0.")
        .max(30, "Số tín chỉ tối đa là 30."),
    ])
    .optional()
    .transform((val) => (typeof val === "number" ? val : undefined)),
  category: z
    .union([courseCategorySchema, z.literal("all"), z.literal(""), z.undefined(), z.null()])
    .optional()
    .transform((val) =>
      val && val !== "all" ? (val as CourseCategory) : undefined,
    ),
  onlyRecruiting: z.coerce.boolean().optional().default(false),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});

export type CourseFilterInput = z.input<typeof courseFilterSchema>;
export type NormalizedCourseFilter = z.infer<typeof courseFilterSchema>;

export const courseColumnMappingSchema = z.object({
  code: z.string().trim().min(1, "Vui lòng chọn cột Mã học phần."),
  name: z.string().trim().min(1, "Vui lòng chọn cột Tên học phần."),
  credits: z.string().trim().min(1, "Vui lòng chọn cột Số tín chỉ."),
  recommendedSemester: z.string().trim().nullable().optional().default(null),
  curriculumVersion: z.string().trim().nullable().optional().default(null),
  category: z.string().trim().nullable().optional().default(null),
  note: z.string().trim().nullable().optional().default(null),
});

export type CourseColumnMapping = z.infer<typeof courseColumnMappingSchema>;

/**
 * Normalized tokens identifying personal grade, GPA, or student score columns
 * that MUST NEVER be stored in the public `courses` catalog.
 */
const FORBIDDEN_GRADE_TOKENS = new Set<string>([
  "diem",
  "diem tk",
  "diem_tk",
  "diemtb",
  "diem tb",
  "diem_tb",
  "diem tong ket",
  "diem_tong_ket",
  "diem trung binh",
  "diem_trung_binh",
  "diem he 4",
  "diem_he_4",
  "diem he 10",
  "diem_he_10",
  "diem chu",
  "diem_chu",
  "diem so",
  "diem_so",
  "diem qua trinh",
  "diem_qua_trinh",
  "diem thi",
  "diem_thi",
  "diem hp",
  "diem_hp",
  "gpa",
  "cpa",
  "grade",
  "grades",
  "final grade",
  "final_grade",
  "letter grade",
  "letter_grade",
  "score",
  "scores",
  "total score",
  "total_score",
  "xep loai",
  "xep_loai",
  "ket qua",
  "ket_qua",
  "tb tich luy",
  "tb_tich_luy",
  "diem tich luy",
  "diem_tich_luy",
  "mssv",
  "ma sv",
  "ma_sv",
  "ma sinh vien",
  "ma_sinh_vien",
  "student code",
  "student_code",
  "student id",
  "student_id",
]);

function normalizeColumnToken(header: string): string {
  const cleaned = normalizeVietnameseText(header)
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned;
}

export function isForbiddenGradeColumn(header: string): boolean {
  const spaced = normalizeColumnToken(header);
  const underscored = spaced.replace(/\s+/g, "_");
  if (FORBIDDEN_GRADE_TOKENS.has(spaced) || FORBIDDEN_GRADE_TOKENS.has(underscored)) {
    return true;
  }
  return (
    /\b(gpa|cpa|grade|grades|score|scores)\b/.test(spaced) ||
    /\bdiem\b/.test(spaced) ||
    /\bxep loai\b/.test(spaced)
  );
}

export function detectForbiddenGradeColumns(headers: ReadonlyArray<string>): string[] {
  return headers.filter((header) => isForbiddenGradeColumn(header));
}

export function stripForbiddenGradeColumns(
  row: Record<string, unknown>,
): { cleaned: Record<string, unknown>; strippedColumns: string[] } {
  const cleaned: Record<string, unknown> = {};
  const strippedColumns: string[] = [];

  for (const [key, value] of Object.entries(row)) {
    if (isForbiddenGradeColumn(key)) {
      strippedColumns.push(key);
    } else {
      cleaned[key] = value;
    }
  }

  return { cleaned, strippedColumns };
}

/**
 * Validates a raw imported row object and rejects any personal grade/GPA columns.
 */
export const courseRawRowNoGradesSchema = z
  .record(z.string(), z.unknown())
  .superRefine((row, ctx) => {
    const forbiddenKeys = Object.keys(row).filter((key) => isForbiddenGradeColumn(key));
    if (forbiddenKeys.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: `Phát hiện cột dữ liệu điểm/cá nhân bị từ chối: ${forbiddenKeys.join(", ")}.`,
      });
    }
  });

export const courseImportRowSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Mã học phần phải có ít nhất 2 ký tự.")
    .max(32, "Mã học phần tối đa 32 ký tự.")
    .transform((val) => val.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(2, "Tên học phần phải có ít nhất 2 ký tự.")
    .max(200, "Tên học phần tối đa 200 ký tự."),
  credits: z.coerce
    .number({ error: "Số tín chỉ phải là số nguyên hợp lệ." })
    .int("Số tín chỉ phải là số nguyên.")
    .min(0, "Số tín chỉ tối thiểu là 0 (hỗ trợ học phần 0 tín chỉ).")
    .max(30, "Số tín chỉ tối đa là 30."),
  recommendedSemester: z
    .union([z.null(), z.undefined(), z.literal("")])
    .transform(() => null)
    .or(
      z.coerce
        .number({ error: "Học kỳ khuyến nghị phải là số nguyên từ 1 đến 12." })
        .int("Học kỳ khuyến nghị phải là số nguyên.")
        .min(1, "Học kỳ khuyến nghị từ 1 đến 12.")
        .max(12, "Học kỳ khuyến nghị từ 1 đến 12."),
    )
    .default(null),
  curriculumVersion: z
    .string()
    .trim()
    .min(1, "Phiên bản CTĐT không được để trống.")
    .max(100, "Phiên bản CTĐT tối đa 100 ký tự.")
    .default("HUTECH-VJIT-CNTT"),
  category: courseCategorySchema.default("core"),
  allowStudyGroup: z.boolean(),
  linkedProjectType: z.enum(["specialized", "graduation"]).nullable().default(null),
  isDemo: z.boolean().default(false),
});

export type ValidatedCourseImportRow = z.infer<typeof courseImportRowSchema>;

export const commitCourseImportSchema = z.object({
  universityId: z.string().uuid("Mã trường đại học không hợp lệ.").optional(),
  fileName: z.string().trim().min(1, "Thiếu tên tệp.").max(255),
  fileType: z.enum(["csv", "xlsx"]),
  isDemo: z.boolean().optional().default(false),
  notes: z.string().trim().max(500).optional(),
  rows: z
    .array(courseImportRowSchema)
    .min(1, "Danh sách học phần import không được rỗng.")
    .max(2000, "Tối đa 2000 học phần mỗi lần import."),
});

export type CommitCourseImportInput = z.infer<typeof commitCourseImportSchema>;

export const toggleCourseStudyGroupSchema = z.object({
  courseId: z.string().uuid("Mã học phần không hợp lệ."),
  allow: z.boolean(),
});
