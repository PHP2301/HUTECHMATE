import { z } from "zod";

export const profileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Tên hiển thị phải có ít nhất 2 ký tự.")
    .max(80, "Tên hiển thị tối đa 80 ký tự."),
  universityId: z.string().uuid("Vui lòng chọn trường đại học."),
  facultyId: z.string().uuid("Vui lòng chọn khoa hoặc viện."),
  majorId: z.string().uuid("Vui lòng chọn ngành học."),
  academicYear: z.coerce
    .number()
    .int()
    .min(1, "Năm học từ 1 đến 7.")
    .max(7, "Năm học từ 1 đến 7."),
  preferredRole: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập vị trí mong muốn trong nhóm.")
    .max(80, "Tối đa 80 ký tự."),
  interestedProjectType: z.enum(["specialized", "graduation"], {
    error: "Vui lòng chọn loại đồ án quan tâm.",
  }),
  skillIds: z
    .array(z.string().uuid())
    .min(1, "Vui lòng chọn ít nhất 1 kỹ năng.")
    .max(20, "Chọn tối đa 20 kỹ năng."),
  bio: z.string().trim().max(600, "Giới thiệu tối đa 600 ký tự.").optional().default(""),
  githubUrl: z.string().trim().max(255).optional().default(""),
  portfolioUrl: z.string().trim().max(255).optional().default(""),
  studentCode: z.string().trim().max(32).optional().default(""),
  phone: z.string().trim().max(24).optional().default(""),
});

export const accountDeletionRequestSchema = z.object({
  confirmationText: z.literal("XOA TAI KHOAN", {
    error: 'Vui lòng nhập chính xác "XOA TAI KHOAN" để xác nhận.',
  }),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
