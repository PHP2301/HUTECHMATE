import { z } from "zod";

export const moderationTargetTypeSchema = z.enum([
  "study_group",
  "project_group",
  "recruitment_post",
]);

export const moderationActionSchema = z.enum(["approve", "reject", "hide", "restore"]);

export const moderateEntitySchema = z
  .object({
    targetType: moderationTargetTypeSchema,
    targetId: z.string().uuid("Đối tượng kiểm duyệt không hợp lệ."),
    action: moderationActionSchema,
    reason: z.string().trim().max(500, "Lý do tối đa 500 ký tự.").optional().default(""),
  })
  .superRefine((val, ctx) => {
    if ((val.action === "reject" || val.action === "hide") && val.reason.trim().length < 4) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Bắt buộc nhập lý do tối thiểu 4 ký tự khi từ chối hoặc ẩn nội dung.",
      });
    }
  });

export const updateUserAccountStatusSchema = z.object({
  userId: z.string().uuid("Tài khoản không hợp lệ."),
  accountStatus: z.enum(["active", "suspended"]),
  reason: z
    .string()
    .trim()
    .min(4, "Bắt buộc nhập lý do tối thiểu 4 ký tự.")
    .max(500, "Lý do tối đa 500 ký tự."),
});

export const skillCategorySchema = z.enum([
  "Frontend",
  "Backend",
  "Mobile",
  "Data",
  "AI",
  "Game",
  "UI/UX",
  "DevOps",
  "Other",
]);

export const upsertSkillSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2, "Slug tối thiểu 2 ký tự.")
    .max(60, "Slug tối đa 60 ký tự.")
    .regex(/^[a-z0-9-]+$/, "Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang."),
  name: z
    .string()
    .trim()
    .min(2, "Tên kỹ năng tối thiểu 2 ký tự.")
    .max(80, "Tên kỹ năng tối đa 80 ký tự."),
  category: skillCategorySchema,
  isActive: z.boolean().default(true),
});

export const toggleSkillActiveSchema = z.object({
  skillId: z.string().uuid("Mã kỹ năng không hợp lệ."),
  isActive: z.boolean(),
});

export type ModerateEntityInput = z.infer<typeof moderateEntitySchema>;
export type UpdateUserAccountStatusInput = z.infer<typeof updateUserAccountStatusSchema>;
export type UpsertSkillInput = z.infer<typeof upsertSkillSchema>;
export type ToggleSkillActiveInput = z.infer<typeof toggleSkillActiveSchema>;
