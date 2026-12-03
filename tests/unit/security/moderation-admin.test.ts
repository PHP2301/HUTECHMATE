import { describe, expect, it } from "vitest";
import {
  moderateEntitySchema,
  updateUserAccountStatusSchema,
  upsertSkillSchema,
} from "@/features/admin/schemas";
import { resolveReportSchema, submitReportSchema } from "@/features/moderation/schemas";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("Admin & Moderation Validation Rules", () => {
  it("requires a mandatory reason when rejecting or hiding content", () => {
    expect(
      moderateEntitySchema.safeParse({
        targetType: "study_group",
        targetId: VALID_UUID,
        action: "approve",
      }).success,
    ).toBe(true);

    const rejectNoReason = moderateEntitySchema.safeParse({
      targetType: "study_group",
      targetId: VALID_UUID,
      action: "reject",
      reason: "",
    });
    expect(rejectNoReason.success).toBe(false);

    const hideShortReason = moderateEntitySchema.safeParse({
      targetType: "project_group",
      targetId: VALID_UUID,
      action: "hide",
      reason: "ab",
    });
    expect(hideShortReason.success).toBe(false);

    const rejectWithReason = moderateEntitySchema.safeParse({
      targetType: "recruitment_post",
      targetId: VALID_UUID,
      action: "reject",
      reason: "Nội dung chưa mô tả rõ vai trò cần tuyển.",
    });
    expect(rejectWithReason.success).toBe(true);
  });

  it("validates user status moderation and skill upsert schemas", () => {
    expect(
      updateUserAccountStatusSchema.safeParse({
        userId: VALID_UUID,
        accountStatus: "suspended",
        reason: "Vi phạm quy định cộng đồng nhiều lần.",
      }).success,
    ).toBe(true);

    expect(
      upsertSkillSchema.safeParse({
        slug: "nextjs",
        name: "Next.js",
        category: "Frontend",
        isActive: true,
      }).success,
    ).toBe(true);

    expect(
      upsertSkillSchema.safeParse({
        slug: "Invalid Slug!",
        name: "Bad",
        category: "Frontend",
        isActive: true,
      }).success,
    ).toBe(false);
  });

  it("validates report submission and resolution schemas", () => {
    expect(
      submitReportSchema.safeParse({
        targetType: "message",
        targetId: VALID_UUID,
        reason: "Ngôn từ thiếu tôn trọng",
        details: "Tin nhắn trong nhóm đồ án",
      }).success,
    ).toBe(true);

    expect(
      resolveReportSchema.safeParse({
        reportId: VALID_UUID,
        status: "resolved",
        note: "Đã nhắc nhở và ẩn nội dung vi phạm.",
      }).success,
    ).toBe(true);
  });
});
