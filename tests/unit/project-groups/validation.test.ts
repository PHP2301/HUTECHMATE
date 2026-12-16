import { describe, expect, it } from "vitest";
import {
  createProjectGroupSchema,
  vietnamDate,
  evaluateJoinRequestEligibility,
  normalizeProjectSkillRequirements,
} from "@/features/project-groups/schemas";
import { createRecruitmentPostSchema } from "@/features/recruitment/schemas";

describe("Project Group & Recruitment Validation", () => {
  const majorId = "33333333-3333-4333-8333-333333333301";
  const termId = "44444444-4444-4444-8444-444444444401";
  const skillA = "55555555-5555-4555-8555-555555555501";
  const skillB = "55555555-5555-4555-8555-555555555502";

  it("applies the local calendar date in Vietnam and rejects invalid or past deadlines", () => {
    expect(vietnamDate(new Date("2026-12-15T16:59:59Z"))).toBe("2026-12-15");
    expect(vietnamDate(new Date("2026-12-15T17:00:00Z"))).toBe("2026-12-16");
    const deadline = createProjectGroupSchema.shape.recruitmentDeadline;
    expect(deadline.safeParse("2020-01-01").success).toBe(false);
    expect(deadline.safeParse("2099-02-30").success).toBe(false);
    expect(deadline.safeParse(vietnamDate()).success).toBe(true);
  });

  it("validates project group creation bounds and deduplicates required/preferred skills", () => {
    const parsed = createProjectGroupSchema.safeParse({
      title: "Nhóm đồ án UniMate Matching Platform",
      projectType: "graduation",
      majorId,
      termId,
      summary: "Xây dựng nền tảng kết nối sinh viên tìm nhóm đồ án với Next.js và PostgreSQL.",
      maxMembers: 4,
      recruitingRoles: ["Frontend", "Backend"],
      recruitmentDeadline: vietnamDate(),
      requiredSkillIds: [skillA, skillA],
      preferredSkillIds: [skillA, skillB],
    });
    expect(parsed.success).toBe(true);

    const normalized = normalizeProjectSkillRequirements([skillA, skillA], [skillA, skillB]);
    expect(normalized).toEqual({
      requiredSkillIds: [skillA],
      preferredSkillIds: [skillB],
    });

    const invalidMax = createProjectGroupSchema.safeParse({
      title: "Nhóm đồ án quá lớn",
      projectType: "specialized",
      majorId,
      termId,
      summary: "Mô tả đủ dài để vượt qua kiểm tra tối thiểu 10 ký tự.",
      maxMembers: 15,
    });
    expect(invalidMax.success).toBe(false);
  });

  it("enforces join request eligibility rules (no duplicate pending, no full/closed/unapproved)", () => {
    const base = {
      applicantId: "u-student",
      leaderId: "u-leader",
      moderationStatus: "approved" as const,
      operationalStatus: "recruiting" as const,
      currentMemberCount: 2,
      maxMembers: 4,
      isActiveMember: false,
      hasPendingRequest: false,
    };

    expect(evaluateJoinRequestEligibility(base)).toEqual({ allowed: true });
    expect(evaluateJoinRequestEligibility({ ...base, hasPendingRequest: true }).allowed).toBe(false);
    expect(evaluateJoinRequestEligibility({ ...base, isActiveMember: true }).allowed).toBe(false);
    expect(evaluateJoinRequestEligibility({ ...base, applicantId: "u-leader" }).allowed).toBe(false);
    expect(evaluateJoinRequestEligibility({ ...base, moderationStatus: "pending" }).allowed).toBe(false);
    expect(evaluateJoinRequestEligibility({ ...base, operationalStatus: "full" }).allowed).toBe(false);
    expect(evaluateJoinRequestEligibility({ ...base, currentMemberCount: 4 }).allowed).toBe(false);
  });

  it("requires projectGroupId for recruiting_members posts but allows null for seeking_group", () => {
    const seeking = createRecruitmentPostSchema.safeParse({
      postType: "seeking_group",
      projectType: "specialized",
      title: "Sinh viên Frontend React tìm nhóm đồ án",
      content: "Mình có kinh nghiệm React, TypeScript và Tailwind CSS, tìm nhóm đồ án chuyên ngành.",
      desiredRoles: ["Frontend"],
    });
    expect(seeking.success).toBe(true);

    const recruitingWithoutGroup = createRecruitmentPostSchema.safeParse({
      postType: "recruiting_members",
      projectType: "graduation",
      title: "Tuyển thành viên Backend Spring Boot",
      content: "Nhóm đang thiếu 1 thành viên làm API cho đồ án tốt nghiệp.",
      desiredRoles: ["Backend"],
    });
    expect(recruitingWithoutGroup.success).toBe(false);

    const recruitingWithGroup = createRecruitmentPostSchema.safeParse({
      postType: "recruiting_members",
      projectGroupId: "66666666-6666-4666-8666-666666666601",
      projectType: "graduation",
      title: "Tuyển thành viên Backend Spring Boot",
      content: "Nhóm đang thiếu 1 thành viên làm API cho đồ án tốt nghiệp.",
      desiredRoles: ["Backend"],
    });
    expect(recruitingWithGroup.success).toBe(true);
  });
});
