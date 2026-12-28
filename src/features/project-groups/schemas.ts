import { z } from "zod";
import type {
  ModerationStatus,
  ProjectGroupStatus,
  ProjectType,
} from "@/types/database";

// Recruiting remains open through the end of the stated day in Vietnam.
export function vietnamDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
}

export const PROJECT_TYPES: readonly ProjectType[] = [
  "specialized",
  "graduation",
] as const;

export const PROJECT_GROUP_STATUSES: readonly ProjectGroupStatus[] = [
  "recruiting",
  "full",
  "closed",
  "cancelled",
] as const;

export const createProjectGroupSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, "Tên nhóm đồ án phải có ít nhất 4 ký tự.")
    .max(140, "Tên nhóm đồ án tối đa 140 ký tự."),
  projectType: z.enum(PROJECT_TYPES, {
    error: "Vui lòng chọn loại đồ án (chuyên ngành hoặc tốt nghiệp).",
  }),
  majorId: z.string().uuid("Vui lòng chọn ngành học."),
  termId: z.string().uuid("Vui lòng chọn học kỳ."),
  courseId: z
    .union([z.string().uuid(), z.null(), z.undefined(), z.literal("")])
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  summary: z
    .string()
    .trim()
    .min(10, "Mô tả định hướng đồ án tối thiểu 10 ký tự.")
    .max(1200, "Mô tả định hướng đồ án tối đa 1200 ký tự."),
  maxMembers: z.coerce
    .number({ error: "Số thành viên tối đa phải là số nguyên." })
    .int("Số thành viên tối đa phải là số nguyên.")
    .min(2, "Nhóm đồ án tối thiểu 2 thành viên.")
    .max(10, "Nhóm đồ án tối đa 10 thành viên."),
  recruitingRoles: z
    .array(z.string().trim().min(1).max(60))
    .max(10, "Tối đa 10 vai trò cần tuyển.")
    .optional()
    .default([]),
  recruitmentDeadline: z
    .union([
      z.null(),
      z.undefined(),
      z.literal(""),
      z.iso.date("Ngày tuyển không hợp lệ.").refine(value => value >= vietnamDate(), "Hạn tuyển đã qua."),
    ])
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  requiredSkillIds: z
    .array(z.string().uuid("Mã kỹ năng không hợp lệ."))
    .max(20, "Chọn tối đa 20 kỹ năng bắt buộc.")
    .optional()
    .default([]),
  preferredSkillIds: z
    .array(z.string().uuid("Mã kỹ năng không hợp lệ."))
    .max(20, "Chọn tối đa 20 kỹ năng ưu tiên.")
    .optional()
    .default([]),
});

export type CreateProjectGroupInput = z.input<typeof createProjectGroupSchema>;

export const submitJoinRequestSchema = z.object({
  projectGroupId: z.string().uuid("Mã nhóm đồ án không hợp lệ."),
  desiredRole: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập vai trò bạn muốn đảm nhận (tối thiểu 2 ký tự).")
    .max(80, "Vai trò mong muốn tối đa 80 ký tự."),
  message: z
    .string()
    .trim()
    .min(5, "Lời nhắn xin tham gia tối thiểu 5 ký tự.")
    .max(600, "Lời nhắn xin tham gia tối đa 600 ký tự."),
});

export const reviewJoinRequestSchema = z.object({
  requestId: z.string().uuid("Mã yêu cầu tham gia không hợp lệ."),
  note: z.string().trim().max(300, "Ghi chú tối đa 300 ký tự.").optional().default(""),
});

export const joinRequestIdSchema = z.object({
  requestId: z.string().uuid("Mã yêu cầu tham gia không hợp lệ."),
});

export const projectGroupIdSchema = z.object({
  groupId: z.string().uuid("Mã nhóm đồ án không hợp lệ."),
});

export const projectGroupMemberActionSchema = z.object({
  groupId: z.string().uuid("Mã nhóm đồ án không hợp lệ."),
  userId: z.string().uuid("Mã thành viên không hợp lệ."),
});

export const projectGroupFilterSchema = z.object({
  query: z.string().trim().max(100).optional().default(""),
  projectType: z
    .union([z.enum(PROJECT_TYPES), z.literal("all"), z.literal(""), z.undefined()])
    .optional()
    .transform((val) => (val && val !== "all" ? (val as ProjectType) : undefined)),
  majorId: z
    .union([z.string().uuid(), z.literal("all"), z.literal(""), z.undefined()])
    .optional()
    .transform((val) => (val && val !== "all" ? val : undefined)),
  skillId: z
    .union([z.string().uuid(), z.literal("all"), z.literal(""), z.undefined()])
    .optional()
    .transform((val) => (val && val !== "all" ? val : undefined)),
  role: z.string().trim().max(60).optional().default(""),
  recommended: z.boolean().optional().default(false),
  onlyMissingSlots: z.coerce.boolean().optional().default(false),
  onlyRecruiting: z.coerce.boolean().optional().default(false),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type ProjectGroupFilterInput = z.input<typeof projectGroupFilterSchema>;

/**
 * Deduplicates required and preferred skill IDs; required takes precedence over preferred.
 */
export function normalizeProjectSkillRequirements(
  requiredSkillIds: ReadonlyArray<string>,
  preferredSkillIds: ReadonlyArray<string>,
): { requiredSkillIds: string[]; preferredSkillIds: string[] } {
  const uniqueRequired = Array.from(new Set(requiredSkillIds.filter((id) => id.trim().length > 0)));
  const requiredSet = new Set(uniqueRequired);
  const uniquePreferred = Array.from(
    new Set(preferredSkillIds.filter((id) => id.trim().length > 0 && !requiredSet.has(id))),
  );
  return {
    requiredSkillIds: uniqueRequired,
    preferredSkillIds: uniquePreferred,
  };
}

export interface JoinRequestEligibilityInput {
  applicantId: string;
  leaderId: string;
  moderationStatus: ModerationStatus;
  operationalStatus: ProjectGroupStatus;
  currentMemberCount: number;
  maxMembers: number;
  isActiveMember: boolean;
  hasPendingRequest: boolean;
}

export function evaluateJoinRequestEligibility(
  input: JoinRequestEligibilityInput,
): { allowed: true } | { allowed: false; code: "FORBIDDEN" | "CONFLICT"; message: string } {
  if (input.applicantId === input.leaderId) {
    return {
      allowed: false,
      code: "CONFLICT",
      message: "Bạn là trưởng nhóm của nhóm đồ án này.",
    };
  }
  if (input.isActiveMember) {
    return {
      allowed: false,
      code: "CONFLICT",
      message: "Bạn đã là thành viên của nhóm đồ án này.",
    };
  }
  if (input.hasPendingRequest) {
    return {
      allowed: false,
      code: "CONFLICT",
      message: "Bạn đã gửi yêu cầu tham gia đang chờ duyệt cho nhóm này.",
    };
  }
  if (input.moderationStatus !== "approved") {
    return {
      allowed: false,
      code: "CONFLICT",
      message: "Nhóm đồ án này chưa được kiểm duyệt công khai.",
    };
  }
  if (input.operationalStatus !== "recruiting") {
    return {
      allowed: false,
      code: "CONFLICT",
      message: "Nhóm đồ án hiện đã ngừng tuyển thành viên.",
    };
  }
  if (input.currentMemberCount >= input.maxMembers) {
    return {
      allowed: false,
      code: "CONFLICT",
      message: "Nhóm đồ án đã đủ số thành viên tối đa.",
    };
  }
  return { allowed: true };
}

export function getProjectTypeLabel(type: ProjectType): string {
  return type === "specialized" ? "Đồ án chuyên ngành" : "Đồ án tốt nghiệp";
}

export function getProjectGroupStatusLabel(status: ProjectGroupStatus): string {
  switch (status) {
    case "recruiting":
      return "Đang tuyển thành viên";
    case "full":
      return "Đã đủ thành viên";
    case "closed":
      return "Đã đóng tuyển";
    case "cancelled":
      return "Đã hủy";
  }
}
