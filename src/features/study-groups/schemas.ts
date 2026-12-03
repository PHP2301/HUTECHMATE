import { z } from "zod";
import type { ProjectType, StudyDemandReason, StudyGroupStatus } from "@/types/database";

export const STUDY_DEMAND_REASONS: readonly StudyDemandReason[] = [
  "accelerate",
  "retake",
  "improve",
] as const;

export const STUDY_GROUP_STATUSES: readonly StudyGroupStatus[] = [
  "recruiting",
  "target_reached",
  "closed",
  "cancelled",
] as const;

export const createStudyGroupSchema = z
  .object({
    courseId: z.string().uuid("Vui lòng chọn học phần từ danh mục."),
    termId: z.string().uuid("Vui lòng chọn học kỳ."),
    title: z
      .string()
      .trim()
      .min(4, "Tên nhóm học vượt phải có ít nhất 4 ký tự.")
      .max(140, "Tên nhóm học vượt tối đa 140 ký tự."),
    demandReason: z.enum(STUDY_DEMAND_REASONS, {
      error: "Vui lòng chọn lý do đăng ký (học vượt, học lại hoặc học cải thiện).",
    }),
    targetSize: z.coerce
      .number({ error: "Sĩ số mục tiêu phải là số nguyên." })
      .int("Sĩ số mục tiêu phải là số nguyên.")
      .min(5, "Sĩ số mục tiêu tối thiểu là 5 sinh viên.")
      .max(120, "Sĩ số mục tiêu tối đa là 120 sinh viên."),
    maxSize: z.coerce
      .number({ error: "Sĩ số tối đa phải là số nguyên." })
      .int("Sĩ số tối đa phải là số nguyên.")
      .min(5, "Sĩ số tối đa tối thiểu là 5 sinh viên.")
      .max(150, "Sĩ số tối đa không vượt quá 150 sinh viên."),
    description: z
      .string()
      .trim()
      .max(1000, "Mô tả tối đa 1000 ký tự.")
      .optional()
      .default(""),
  })
  .refine((data) => data.maxSize >= data.targetSize, {
    path: ["maxSize"],
    message: "Sĩ số tối đa phải lớn hơn hoặc bằng sĩ số mục tiêu.",
  });

export type CreateStudyGroupInput = z.input<typeof createStudyGroupSchema>;

export const joinStudyGroupSchema = z.object({
  groupId: z.string().uuid("Mã nhóm học vượt không hợp lệ."),
  demandReason: z
    .enum(STUDY_DEMAND_REASONS, {
      error: "Lý do tham gia không hợp lệ.",
    })
    .optional()
    .default("accelerate"),
});

export const studyGroupIdSchema = z.object({
  groupId: z.string().uuid("Mã nhóm học vượt không hợp lệ."),
});

export const studyGroupFilterSchema = z.object({
  query: z.string().trim().max(100).optional().default(""),
  courseId: z.string().uuid().optional(),
  demandReason: z
    .union([z.enum(STUDY_DEMAND_REASONS), z.literal("all"), z.literal(""), z.undefined()])
    .optional()
    .transform((val) => (val && val !== "all" ? (val as StudyDemandReason) : undefined)),
  status: z
    .union([z.enum(STUDY_GROUP_STATUSES), z.literal("all"), z.literal(""), z.undefined()])
    .optional()
    .transform((val) => (val && val !== "all" ? (val as StudyGroupStatus) : undefined)),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type StudyGroupFilterInput = z.input<typeof studyGroupFilterSchema>;

export interface CourseEligibilityTarget {
  code: string;
  name: string;
  isActive: boolean;
  allowStudyGroup: boolean;
  linkedProjectType: ProjectType | null;
}

export type StudyGroupEligibilityResult =
  | { eligible: true }
  | {
      eligible: false;
      code: "NOT_FOUND" | "CONFLICT" | "FORBIDDEN";
      message: string;
      redirectTo?: string;
    };

export function evaluateStudyGroupCourseEligibility(
  course: CourseEligibilityTarget | null,
): StudyGroupEligibilityResult {
  if (!course || !course.isActive) {
    return {
      eligible: false,
      code: "NOT_FOUND",
      message: "Học phần không tồn tại hoặc đã ngừng hoạt động trong danh mục.",
    };
  }

  const normalizedCode = course.code.trim().toUpperCase();
  const projectType: ProjectType | null =
    course.linkedProjectType ??
    (normalizedCode === "CMP436"
      ? "specialized"
      : normalizedCode === "CMP497"
        ? "graduation"
        : null);

  if (projectType) {
    const projectLabel =
      projectType === "specialized" ? "Đồ án chuyên ngành" : "Đồ án tốt nghiệp";
    return {
      eligible: false,
      code: "CONFLICT",
      message: `Học phần ${normalizedCode} (${course.name}) thuộc module ${projectLabel}. Vui lòng tạo nhóm tại mục Đồ án.`,
      redirectTo: `/projects/new?type=${projectType}`,
    };
  }

  if (!course.allowStudyGroup) {
    return {
      eligible: false,
      code: "FORBIDDEN",
      message: `Quản trị viên đã tắt tính năng mở nhóm học vượt cho học phần ${normalizedCode} (${course.name}).`,
    };
  }

  return { eligible: true };
}

export function getStudyDemandReasonLabel(reason: StudyDemandReason): string {
  switch (reason) {
    case "accelerate":
      return "Học vượt";
    case "retake":
      return "Học lại";
    case "improve":
      return "Học cải thiện";
  }
}

export function getStudyGroupStatusLabel(status: StudyGroupStatus): string {
  switch (status) {
    case "recruiting":
      return "Đang tập hợp nhu cầu";
    case "target_reached":
      return "Đã đạt sĩ số đề xuất";
    case "closed":
      return "Đã đóng";
    case "cancelled":
      return "Đã hủy";
  }
}
