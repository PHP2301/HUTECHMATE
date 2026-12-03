import { z } from "zod";
import type { ProjectType, RecruitmentPostType } from "@/types/database";

export const RECRUITMENT_POST_TYPES: readonly RecruitmentPostType[] = [
  "seeking_group",
  "recruiting_members",
] as const;

export const createRecruitmentPostSchema = z
  .object({
    postType: z.enum(RECRUITMENT_POST_TYPES, {
      error: "Vui lòng chọn loại bài đăng (tìm nhóm hoặc tuyển thành viên).",
    }),
    projectGroupId: z
      .union([z.string().uuid(), z.null(), z.undefined(), z.literal("")])
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    majorId: z
      .union([z.string().uuid(), z.null(), z.undefined(), z.literal("")])
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    projectType: z
      .enum(["specialized", "graduation"], {
        error: "Loại đồ án không hợp lệ.",
      })
      .default("specialized"),
    title: z
      .string()
      .trim()
      .min(5, "Tiêu đề bài đăng phải có ít nhất 5 ký tự.")
      .max(140, "Tiêu đề bài đăng tối đa 140 ký tự."),
    content: z
      .string()
      .trim()
      .min(10, "Nội dung bài đăng phải có ít nhất 10 ký tự.")
      .max(1500, "Nội dung bài đăng tối đa 1500 ký tự."),
    desiredRoles: z
      .array(z.string().trim().min(1).max(60))
      .max(10, "Tối đa 10 vai trò.")
      .optional()
      .default([]),
  })
  .refine(
    (data) => data.postType === "seeking_group" || data.projectGroupId !== null,
    {
      path: ["projectGroupId"],
      message: "Bài đăng tuyển thành viên bắt buộc phải liên kết với một nhóm đồ án.",
    },
  );

export type CreateRecruitmentPostInput = z.input<typeof createRecruitmentPostSchema>;

export const recruitmentPostIdSchema = z.object({
  postId: z.string().uuid("Mã bài đăng không hợp lệ."),
});

export const recruitmentFilterSchema = z.object({
  query: z.string().trim().max(100).optional().default(""),
  postType: z
    .union([z.enum(RECRUITMENT_POST_TYPES), z.literal("all"), z.literal(""), z.undefined()])
    .optional()
    .transform((val) => (val && val !== "all" ? (val as RecruitmentPostType) : undefined)),
  projectType: z
    .union([
      z.enum(["specialized", "graduation"]),
      z.literal("all"),
      z.literal(""),
      z.undefined(),
    ])
    .optional()
    .transform((val) => (val && val !== "all" ? (val as ProjectType) : undefined)),
  majorId: z
    .union([z.string().uuid(), z.literal("all"), z.literal(""), z.undefined()])
    .optional()
    .transform((val) => (val && val !== "all" ? val : undefined)),
  onlyOpen: z.coerce.boolean().optional().default(true),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type RecruitmentFilterInput = z.input<typeof recruitmentFilterSchema>;
