import { describe, expect, it } from "vitest";
import {
  createStudyGroupSchema,
  evaluateStudyGroupCourseEligibility,
  getStudyGroupStatusLabel,
} from "@/features/study-groups/schemas";

describe("Study Group Validation & Course Routing", () => {
  const validCourseId = "11111111-1111-4111-8111-111111111101";
  const validTermId = "44444444-4444-4444-8444-444444444401";

  it("validates study group creation input and enforces maxSize >= targetSize", () => {
    const ok = createStudyGroupSchema.safeParse({
      courseId: validCourseId,
      termId: validTermId,
      title: "Nhóm học vượt Lập trình Web HK2",
      demandReason: "accelerate",
      targetSize: 15,
      maxSize: 30,
      description: "Tập hợp nhu cầu mở lớp học vượt buổi tối.",
    });
    expect(ok.success).toBe(true);

    const invalidBounds = createStudyGroupSchema.safeParse({
      courseId: validCourseId,
      termId: validTermId,
      title: "Nhóm học vượt",
      demandReason: "retake",
      targetSize: 25,
      maxSize: 20,
    });
    expect(invalidBounds.success).toBe(false);

    const tooSmall = createStudyGroupSchema.safeParse({
      courseId: validCourseId,
      termId: validTermId,
      title: "Nhóm học vượt",
      demandReason: "improve",
      targetSize: 3,
      maxSize: 10,
    });
    expect(tooSmall.success).toBe(false);
  });

  it("routes CMP436 and CMP497 to Project Groups instead of creating study groups", () => {
    const cmp436 = evaluateStudyGroupCourseEligibility({
      code: "CMP436",
      name: "Đồ án chuyên ngành",
      isActive: true,
      allowStudyGroup: false,
      linkedProjectType: "specialized",
    });
    expect(cmp436).toMatchObject({
      eligible: false,
      code: "CONFLICT",
      redirectTo: "/projects/new?type=specialized",
    });

    const cmp497 = evaluateStudyGroupCourseEligibility({
      code: "CMP497",
      name: "Đồ án tốt nghiệp",
      isActive: true,
      allowStudyGroup: false,
      linkedProjectType: "graduation",
    });
    expect(cmp497).toMatchObject({
      eligible: false,
      code: "CONFLICT",
      redirectTo: "/projects/new?type=graduation",
    });
  });

  it("blocks study group creation when allowStudyGroup is false or course is inactive", () => {
    const disabled = evaluateStudyGroupCourseEligibility({
      code: "DEF001",
      name: "Giáo dục quốc phòng và an ninh 1",
      isActive: true,
      allowStudyGroup: false,
      linkedProjectType: null,
    });
    expect(disabled).toMatchObject({
      eligible: false,
      code: "FORBIDDEN",
    });

    const inactive = evaluateStudyGroupCourseEligibility(null);
    expect(inactive).toMatchObject({
      eligible: false,
      code: "NOT_FOUND",
    });

    const allowed = evaluateStudyGroupCourseEligibility({
      code: "CMP202",
      name: "Cơ sở dữ liệu",
      isActive: true,
      allowStudyGroup: true,
      linkedProjectType: null,
    });
    expect(allowed).toEqual({ eligible: true });
  });

  it("displays 'Đã đạt sĩ số đề xuất' when target reached and never claims school opened a class", () => {
    const label = getStudyGroupStatusLabel("target_reached");
    expect(label).toBe("Đã đạt sĩ số đề xuất");
    expect(label).not.toContain("Nhà trường đã mở lớp");
  });
});
