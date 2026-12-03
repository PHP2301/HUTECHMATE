import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildCourseUpsertPayload,
  parseRawCourseFile,
  validateAndBuildCourseImportPreview,
} from "@/features/courses/parser";
import { courseFilterSchema } from "@/features/courses/schemas";
import {
  createProjectGroupSchema,
  evaluateJoinRequestEligibility,
  normalizeProjectSkillRequirements,
  projectGroupFilterSchema,
} from "@/features/project-groups/schemas";
import {
  computeSkillMatchScore,
  filterEligibleRecommendedGroups,
  formatMatchScoreLabel,
  rankRecommendedGroups,
} from "@/features/recommendations/engine";
import { createRecruitmentPostSchema } from "@/features/recruitment/schemas";
import {
  createStudyGroupSchema,
  evaluateStudyGroupCourseEligibility,
  getStudyGroupStatusLabel,
} from "@/features/study-groups/schemas";
import { matchesVietnameseQuery } from "@/lib/security/vietnamese";

describe("UniMate Matching & Curriculum Integration Flow", () => {
  it("runs the full demo course ingestion -> Vietnamese search -> CMP436/CMP497 policy routing flow", async () => {
    const demoPath = path.resolve(process.cwd(), "data/demo_courses_sample.csv");
    const csvText = fs.readFileSync(demoPath, "utf8");

    const parsed = await parseRawCourseFile({
      fileName: "demo_courses_sample.csv",
      content: csvText,
    });
    const preview = validateAndBuildCourseImportPreview({
      fileName: parsed.fileName,
      fileType: parsed.fileType,
      headers: parsed.headers,
      rawRows: parsed.rawRows,
    });

    expect(preview.canCommit).toBe(true);
    expect(preview.validRows.length).toBeGreaterThanOrEqual(10);

    const payload = buildCourseUpsertPayload(
      "11111111-1111-4111-8111-111111111101",
      preview.validRows,
    );

    // 1. Vietnamese diacritic-insensitive search across imported courses
    const filter = courseFilterSchema.parse({
      query: "co so du lieu",
      credits: "all",
      category: "all",
      page: 1,
      pageSize: 20,
    });
    const searchHits = payload.filter((course) =>
      matchesVietnameseQuery(`${course.code} ${course.name}`, filter.query),
    );
    expect(searchHits.some((c) => c.code === "CMP202")).toBe(true);

    // 2. Study group eligibility & CMP436/CMP497 routing
    const cmp202 = payload.find((c) => c.code === "CMP202");
    expect(cmp202).toBeDefined();
    expect(
      evaluateStudyGroupCourseEligibility(
        cmp202
          ? {
              code: cmp202.code,
              name: cmp202.name,
              isActive: cmp202.is_active,
              allowStudyGroup: cmp202.allow_study_group,
              linkedProjectType: cmp202.linked_project_type,
            }
          : null,
      ),
    ).toEqual({ eligible: true });

    const cmp436 = payload.find((c) => c.code === "CMP436");
    expect(cmp436).toBeDefined();
    expect(
      evaluateStudyGroupCourseEligibility(
        cmp436
          ? {
              code: cmp436.code,
              name: cmp436.name,
              isActive: cmp436.is_active,
              allowStudyGroup: cmp436.allow_study_group,
              linkedProjectType: cmp436.linked_project_type,
            }
          : null,
      ),
    ).toMatchObject({
      eligible: false,
      code: "CONFLICT",
      redirectTo: "/projects/new?type=specialized",
    });

    const cmp497 = payload.find((c) => c.code === "CMP497");
    expect(cmp497).toBeDefined();
    expect(
      evaluateStudyGroupCourseEligibility(
        cmp497
          ? {
              code: cmp497.code,
              name: cmp497.name,
              isActive: cmp497.is_active,
              allowStudyGroup: cmp497.allow_study_group,
              linkedProjectType: cmp497.linked_project_type,
            }
          : null,
      ),
    ).toMatchObject({
      eligible: false,
      code: "CONFLICT",
      redirectTo: "/projects/new?type=graduation",
    });

    // 3. Zero-credit defense course is preserved and blocked from study group creation
    const def1 = payload.find((c) => c.code === "DEF001");
    expect(def1?.credits).toBe(0);
    expect(def1?.allow_study_group).toBe(false);

    // 4. Target-reached phrasing policy
    const reachedLabel = getStudyGroupStatusLabel("target_reached");
    expect(reachedLabel).toBe("Đã đạt sĩ số đề xuất");
    expect(reachedLabel).not.toContain("Nhà trường đã mở lớp");
  });

  it("maintains SQL-parity recommendation scoring, filtering, and validation across project & study flows", () => {
    const majorId = "33333333-3333-4333-8333-333333333301";
    const termId = "44444444-4444-4444-8444-444444444401";
    const courseId = "11111111-1111-4111-8111-111111111101";
    const sReact = "55555555-5555-4555-8555-555555555501";
    const sTs = "55555555-5555-4555-8555-555555555502";
    const sDocker = "55555555-5555-4555-8555-555555555503";

    const studyValidation = createStudyGroupSchema.safeParse({
      courseId,
      termId,
      title: "Nhóm học vượt Cơ sở dữ liệu HK2",
      demandReason: "accelerate",
      targetSize: 15,
      maxSize: 30,
      description: "Mong muốn học buổi sáng thứ 3 hoặc thứ 5.",
    });
    expect(studyValidation.success).toBe(true);

    const projectValidation = createProjectGroupSchema.safeParse({
      title: "Nhóm Đồ án UniMate Skill Matcher",
      projectType: "specialized",
      majorId,
      termId,
      summary: "Hệ thống gợi ý nhóm đồ án theo trọng số kỹ năng giải thích được.",
      maxMembers: 4,
      recruitingRoles: ["Frontend", "Backend"],
      requiredSkillIds: [sReact, sTs],
      preferredSkillIds: [sTs, sDocker],
    });
    expect(projectValidation.success).toBe(true);

    const normalizedSkills = normalizeProjectSkillRequirements(
      [sReact, sTs],
      [sTs, sDocker],
    );
    expect(normalizedSkills).toEqual({
      requiredSkillIds: [sReact, sTs],
      preferredSkillIds: [sDocker],
    });

    const filterCheck = projectGroupFilterSchema.parse({
      projectType: "specialized",
      majorId,
      skillId: sReact,
      role: "frontend",
      onlyMissingSlots: true,
    });
    expect(filterCheck.onlyMissingSlots).toBe(true);
    expect(filterCheck.skillId).toBe(sReact);

    const userId = "u-applicant";
    const candidateGroups = [
      {
        id: "g-1",
        moderationStatus: "approved" as const,
        operationalStatus: "recruiting" as const,
        currentMemberCount: 2,
        maxMembers: 4,
        activeMemberIds: ["u-leader"],
        updatedAt: "2026-12-03T09:00:00Z",
        requirements: [
          { skillId: sReact, name: "React", requirementLevel: "required" as const, isActive: true },
          { skillId: sTs, name: "TypeScript", requirementLevel: "required" as const, isActive: true },
          { skillId: sDocker, name: "Docker", requirementLevel: "preferred" as const, isActive: true },
        ],
      },
      {
        id: "g-2-no-skills",
        moderationStatus: "approved" as const,
        operationalStatus: "recruiting" as const,
        currentMemberCount: 1,
        maxMembers: 4,
        activeMemberIds: ["u-leader-2"],
        updatedAt: "2026-12-03T10:00:00Z",
        requirements: [],
      },
      {
        id: "g-3-full",
        moderationStatus: "approved" as const,
        operationalStatus: "full" as const,
        currentMemberCount: 4,
        maxMembers: 4,
        activeMemberIds: ["u-leader-3"],
        updatedAt: "2026-12-03T11:00:00Z",
        requirements: [
          { skillId: sReact, name: "React", requirementLevel: "required" as const, isActive: true },
        ],
      },
    ];

    const eligible = filterEligibleRecommendedGroups(candidateGroups, userId);
    expect(eligible.map((g) => g.id)).toEqual(["g-1", "g-2-no-skills"]);

    const scored = eligible.map((g) => {
      const match = computeSkillMatchScore([sReact, sDocker], g.requirements);
      return {
        id: g.id,
        updatedAt: g.updatedAt,
        ...match,
      };
    });

    const ranked = rankRecommendedGroups(scored);
    expect(ranked[0]?.id).toBe("g-1");
    expect(ranked[0]?.matchScore).toBe(60); // (2 + 1) / (2 + 2 + 1) = 3/5 = 60%
    expect(ranked[0]?.matchedSkills).toEqual(["Docker", "React"]);
    expect(ranked[0]?.missingSkills).toEqual(["TypeScript"]);
    expect(formatMatchScoreLabel(ranked[0]?.matchScore ?? null)).toBe(
      "60% phù hợp kỹ năng",
    );

    expect(ranked[1]?.id).toBe("g-2-no-skills");
    expect(ranked[1]?.matchScore).toBeNull();
    expect(formatMatchScoreLabel(ranked[1]?.matchScore ?? null)).toBe(
      "Chưa đủ dữ liệu",
    );

    expect(
      evaluateJoinRequestEligibility({
        applicantId: userId,
        leaderId: "u-leader",
        moderationStatus: "approved",
        operationalStatus: "recruiting",
        currentMemberCount: 2,
        maxMembers: 4,
        isActiveMember: false,
        hasPendingRequest: false,
      }),
    ).toEqual({ allowed: true });

    expect(
      createRecruitmentPostSchema.safeParse({
        postType: "seeking_group",
        projectType: "specialized",
        majorId,
        title: "Tìm nhóm Đồ án chuyên ngành Frontend",
        content: "Mình có kỹ năng React và TypeScript, cần tìm nhóm còn slot.",
        desiredRoles: ["Frontend"],
      }).success,
    ).toBe(true);
  });
});
