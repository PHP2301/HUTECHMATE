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
  formatMatchScoreLabel,
  rankRecommendedGroups,
  type GroupSkillRequirementInput,
} from "@/features/recommendations/engine";
import { createRecruitmentPostSchema } from "@/features/recruitment/schemas";
import {
  createStudyGroupSchema,
  evaluateStudyGroupCourseEligibility,
  getStudyGroupStatusLabel,
} from "@/features/study-groups/schemas";
import { matchesVietnameseQuery, normalizeVietnameseText } from "@/lib/security/vietnamese";

/**
 * Reference implementation mirroring SQL `public.get_recommended_project_groups`
 * for parity verification without requiring a live Postgres instance.
 */
function sqlReferenceMatchScore(
  userActiveSkillIds: ReadonlySet<string>,
  groupSkills: ReadonlyArray<{
    skillId: string;
    requirementLevel: "required" | "preferred";
    isActive: boolean;
  }>,
): number | null {
  const seen = new Map<string, "required" | "preferred">();
  for (const s of groupSkills) {
    if (!s.isActive) continue;
    const prev = seen.get(s.skillId);
    if (!prev || (prev === "preferred" && s.requirementLevel === "required")) {
      seen.set(s.skillId, s.requirementLevel);
    }
  }

  let totalW = 0;
  let matchedW = 0;
  for (const [skillId, level] of seen.entries()) {
    const w = level === "required" ? 2 : 1;
    totalW += w;
    if (userActiveSkillIds.has(skillId)) {
      matchedW += w;
    }
  }

  if (totalW === 0) return null;
  return Math.round((matchedW / totalW) * 100);
}

describe("UniMate End-to-End Matching & Course Flow Integration", () => {
  it("supports Vietnamese diacritic-insensitive course search, 0-credit filtering, and idempotent UPSERT payload", async () => {
    const csvPath = path.resolve(process.cwd(), "data/demo_courses_sample.csv");
    const content = fs.readFileSync(csvPath, "utf8");

    const raw = await parseRawCourseFile({
      fileName: "demo_courses_sample.csv",
      content,
    });
    const preview = validateAndBuildCourseImportPreview({
      fileName: raw.fileName,
      fileType: raw.fileType,
      headers: raw.headers,
      rawRows: raw.rawRows,
    });

    expect(preview.canCommit).toBe(true);
    expect(preview.validRows.length).toBeGreaterThanOrEqual(10);

    // Build idempotent UPSERT payload and verify search_text normalization
    const universityId = "11111111-1111-4111-8111-111111111101";
    const upsertRows = buildCourseUpsertPayload(universityId, preview.validRows);
    expect(upsertRows.every((r) => r.university_id === universityId)).toBe(true);
    expect(upsertRows.every((r) => r.is_demo === true)).toBe(true);

    // Search Vietnamese courses without diacritics
    const filter = courseFilterSchema.parse({
      query: "co so du lieu",
      credits: "3",
      category: "core",
    });
    const matchedCourses = upsertRows.filter((row) => {
      if (filter.credits !== undefined && row.credits !== filter.credits) return false;
      if (filter.category && row.category !== filter.category) return false;
      return matchesVietnameseQuery(`${row.code} ${row.name}`, filter.query);
    });
    expect(matchedCourses.map((c) => c.code)).toContain("CMP202");

    // Verify 0-credit national_defense filter works
    const zeroCreditFilter = courseFilterSchema.parse({ credits: "0" });
    const zeroCreditCourses = upsertRows.filter(
      (row) => row.credits === zeroCreditFilter.credits,
    );
    expect(zeroCreditCourses.length).toBeGreaterThan(0);
    expect(
      zeroCreditCourses.every((c) =>
        normalizeVietnameseText(c.name).includes("quoc phong"),
      ),
    ).toBe(true);
  });

  it("enforces CMP436/CMP497 project routing policy and study group target-reached wording", async () => {
    const csvPath = path.resolve(process.cwd(), "data/demo_courses_sample.csv");
    const content = fs.readFileSync(csvPath, "utf8");
    const raw = await parseRawCourseFile({
      fileName: "demo_courses_sample.csv",
      content,
    });
    const preview = validateAndBuildCourseImportPreview({
      fileName: raw.fileName,
      fileType: raw.fileType,
      headers: raw.headers,
      rawRows: raw.rawRows,
    });

    const cmp436 = preview.validRows.find((r) => r.code === "CMP436");
    const cmp497 = preview.validRows.find((r) => r.code === "CMP497");
    const cmp202 = preview.validRows.find((r) => r.code === "CMP202");
    const def001 = preview.validRows.find((r) => r.code === "DEF001");

    expect(cmp436).toBeDefined();
    expect(cmp497).toBeDefined();
    expect(cmp202).toBeDefined();
    expect(def001).toBeDefined();

    const cmp436Check = evaluateStudyGroupCourseEligibility({
      code: cmp436!.code,
      name: cmp436!.name,
      isActive: true,
      allowStudyGroup: cmp436!.allowStudyGroup,
      linkedProjectType: cmp436!.linkedProjectType,
    });
    expect(cmp436Check).toMatchObject({
      eligible: false,
      code: "CONFLICT",
      redirectTo: "/projects/new?type=specialized",
    });

    const cmp497Check = evaluateStudyGroupCourseEligibility({
      code: cmp497!.code,
      name: cmp497!.name,
      isActive: true,
      allowStudyGroup: cmp497!.allowStudyGroup,
      linkedProjectType: cmp497!.linkedProjectType,
    });
    expect(cmp497Check).toMatchObject({
      eligible: false,
      code: "CONFLICT",
      redirectTo: "/projects/new?type=graduation",
    });

    const defCheck = evaluateStudyGroupCourseEligibility({
      code: def001!.code,
      name: def001!.name,
      isActive: true,
      allowStudyGroup: def001!.allowStudyGroup,
      linkedProjectType: def001!.linkedProjectType,
    });
    expect(defCheck).toMatchObject({
      eligible: false,
      code: "FORBIDDEN",
    });

    const cmp202Check = evaluateStudyGroupCourseEligibility({
      code: cmp202!.code,
      name: cmp202!.name,
      isActive: true,
      allowStudyGroup: cmp202!.allowStudyGroup,
      linkedProjectType: cmp202!.linkedProjectType,
    });
    expect(cmp202Check).toEqual({ eligible: true });

    const targetReachedText = getStudyGroupStatusLabel("target_reached");
    expect(targetReachedText).toBe("Đã đạt sĩ số đề xuất");
    expect(targetReachedText).not.toContain("Nhà trường đã mở lớp");
  });

  it("guarantees 1:1 recommendation score parity with SQL RPC formula and deterministic ranking", () => {
    const userSkills = [
      { skillId: "s-react", isActive: true },
      { skillId: "s-ts", isActive: true },
      { skillId: "s-docker", isActive: true },
      { skillId: "s-inactive", isActive: false },
    ];
    const activeUserSkillSet = new Set(
      userSkills.filter((u) => u.isActive).map((u) => u.skillId),
    );

    const candidateGroups: Array<{
      id: string;
      updatedAt: string;
      reqs: GroupSkillRequirementInput[];
    }> = [
      {
        id: "g-high",
        updatedAt: "2026-12-03T08:00:00Z",
        reqs: [
          { skillId: "s-react", name: "React", requirementLevel: "required", isActive: true },
          { skillId: "s-ts", name: "TypeScript", requirementLevel: "required", isActive: true },
          { skillId: "s-docker", name: "Docker", requirementLevel: "preferred", isActive: true },
        ],
      },
      {
        id: "g-mid",
        updatedAt: "2026-12-03T10:00:00Z",
        reqs: [
          { skillId: "s-react", name: "React", requirementLevel: "required", isActive: true },
          { skillId: "s-node", name: "Node.js", requirementLevel: "required", isActive: true },
          { skillId: "s-docker", name: "Docker", requirementLevel: "preferred", isActive: true },
          { skillId: "s-inactive", name: "Flash", requirementLevel: "required", isActive: false },
        ],
      },
      {
        id: "g-nodata",
        updatedAt: "2026-12-03T12:00:00Z",
        reqs: [],
      },
    ];

    const scored = candidateGroups.map((g) => {
      const engineResult = computeSkillMatchScore(userSkills, g.reqs);
      const sqlScore = sqlReferenceMatchScore(
        activeUserSkillSet,
        g.reqs.map((r) => ({
          skillId: r.skillId,
          requirementLevel: r.requirementLevel,
          isActive: r.isActive !== false,
        })),
      );
      expect(engineResult.matchScore).toBe(sqlScore);
      return {
        id: g.id,
        updatedAt: g.updatedAt,
        matchScore: engineResult.matchScore,
        matchedSkills: engineResult.matchedSkills,
        missingSkills: engineResult.missingSkills,
      };
    });

    const ranked = rankRecommendedGroups(scored);
    expect(ranked.map((g) => g.id)).toEqual(["g-high", "g-mid", "g-nodata"]);
    expect(ranked[0]?.matchScore).toBe(100);
    expect(ranked[1]?.matchScore).toBe(60); // (2 + 1) / (2 + 2 + 1) = 3/5 = 60%
    expect(ranked[1]?.matchedSkills).toEqual(["Docker", "React"]);
    expect(ranked[1]?.missingSkills).toEqual(["Node.js"]);
    expect(ranked[2]?.matchScore).toBeNull();
    expect(formatMatchScoreLabel(ranked[2]!.matchScore)).toBe("Chưa đủ dữ liệu");
  });

  it("validates end-to-end study group, project group, filter, join request, and recruitment schemas", () => {
    const studyParsed = createStudyGroupSchema.safeParse({
      courseId: "11111111-1111-4111-8111-111111111101",
      termId: "44444444-4444-4444-8444-444444444401",
      title: "Nhóm học vượt Cơ sở dữ liệu HK2",
      demandReason: "accelerate",
      targetSize: 20,
      maxSize: 35,
      description: "Ưu tiên học buổi tối thứ 3 và thứ 5.",
    });
    expect(studyParsed.success).toBe(true);

    const skillReq = normalizeProjectSkillRequirements(
      ["55555555-5555-4555-8555-555555555501"],
      [
        "55555555-5555-4555-8555-555555555501",
        "55555555-5555-4555-8555-555555555502",
      ],
    );
    expect(skillReq).toEqual({
      requiredSkillIds: ["55555555-5555-4555-8555-555555555501"],
      preferredSkillIds: ["55555555-5555-4555-8555-555555555502"],
    });

    const projectParsed = createProjectGroupSchema.safeParse({
      title: "Nhóm đồ án tốt nghiệp UniMate",
      projectType: "graduation",
      majorId: "33333333-3333-4333-8333-333333333301",
      termId: "44444444-4444-4444-8444-444444444401",
      summary: "Phát triển hệ thống kết nối nhóm học tập và đồ án cho sinh viên.",
      maxMembers: 5,
      recruitingRoles: ["Frontend", "Backend"],
      recruitmentDeadline: "2027-03-01",
      requiredSkillIds: skillReq.requiredSkillIds,
      preferredSkillIds: skillReq.preferredSkillIds,
    });
    expect(projectParsed.success).toBe(true);

    const filterParsed = projectGroupFilterSchema.parse({
      projectType: "graduation",
      skillId: "55555555-5555-4555-8555-555555555501",
      role: "Frontend",
      onlyMissingSlots: true,
    });
    expect(filterParsed.onlyMissingSlots).toBe(true);
    expect(filterParsed.role).toBe("Frontend");

    expect(
      evaluateJoinRequestEligibility({
        applicantId: "u-applicant",
        leaderId: "u-leader",
        moderationStatus: "approved",
        operationalStatus: "recruiting",
        currentMemberCount: 3,
        maxMembers: 5,
        isActiveMember: false,
        hasPendingRequest: false,
      }),
    ).toEqual({ allowed: true });

    const postParsed = createRecruitmentPostSchema.safeParse({
      postType: "recruiting_members",
      projectGroupId: "66666666-6666-4666-8666-666666666601",
      projectType: "graduation",
      title: "Tuyển 1 Frontend Next.js cho Đồ án tốt nghiệp",
      content: "Nhóm đã có Backend và DB, cần thêm bạn làm giao diện Next.js.",
      desiredRoles: ["Frontend"],
    });
    expect(postParsed.success).toBe(true);
  });
});
