import { z } from "zod";

export const reportTargetTypeSchema = z.enum([
  "study_group",
  "project_group",
  "recruitment_post",
  "profile",
  "message",
]);

export const submitReportSchema = z.object({
  targetType: reportTargetTypeSchema,
  targetId: z.string().uuid("Đối tượng báo cáo không hợp lệ."),
  reason: z
    .string()
    .trim()
    .min(4, "Lý do báo cáo phải có ít nhất 4 ký tự.")
    .max(120, "Lý do báo cáo tối đa 120 ký tự."),
  details: z
    .string()
    .trim()
    .max(1000, "Chi tiết bổ sung tối đa 1000 ký tự.")
    .optional()
    .default(""),
});

export const resolveReportSchema = z.object({
  reportId: z.string().uuid("Mã báo cáo không hợp lệ."),
  status: z.enum(["reviewing", "resolved", "dismissed"], {
    error: "Trạng thái xử lý không hợp lệ.",
  }),
  note: z
    .string()
    .trim()
    .min(4, "Ghi chú xử lý phải có ít nhất 4 ký tự.")
    .max(500, "Ghi chú xử lý tối đa 500 ký tự."),
});

export type SubmitReportInput = z.infer<typeof submitReportSchema>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
