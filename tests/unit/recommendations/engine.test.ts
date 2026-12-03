import { describe, expect, it } from "vitest";
import {
  computeSkillMatchScore,
  filterEligibleRecommendedGroups,
  formatMatchScoreLabel,
  PREFERRED_SKILL_WEIGHT,
  rankRecommendedGroups,
  REQUIRED_SKILL_WEIGHT,
  type EligibleGroupCandidate,
  type GroupSkillRequirementInput,
} from "@/features/recommendations/engine";

describe("Explainable Skill-Matching Recommendation Engine (2:1 weights)", () => {
  const react: GroupSkillRequirementInput = {
    skillId: "s-react",
    name: "React",
    requirementLevel: "required",
    isActive: true,
  };
  const typescript: GroupSkillRequirementInput = {
    skillId: "s-ts",
    name: "TypeScript",
    requirementLevel: "required",
    isActive: true,
  };
  const nodejs: GroupSkillRequirementInput = {
    skillId: "s-node",
    name: "Node.js",
    requirementLevel: "required",
    isActive: true,
  };
  const docker: GroupSkillRequirementInput = {
    skillId: "s-docker",
    name: "Docker",
    requirementLevel: "preferred",
    isActive: true,
  };

  it("Case 1: Full match returns 100% and empty missingSkills", () => {
    const result = computeSkillMatchScore(
      ["s-react", "s-ts", "s-docker"],
      [react, typescript, docker],
    );

    expect(result).toEqual({
      matchScore: 100,
      matchedWeight: 5,
      totalWeight: 5,
      matchedSkills: ["Docker", "React", "TypeScript"],
      missingSkills: [],
    });
    expect(formatMatchScoreLabel(result.matchScore)).toBe("100% phù hợp kỹ năng");
  });

  it("Case 2: Partial match computes weighted score accurately (5/7 = 71%)", () => {
    // Required: React (2) + TypeScript (2) + Node.js (2) = 6; Preferred: Docker (1) => totalWeight = 7
    // User has React (2) + TypeScript (2) + Docker (1) = 5 => round(5/7 * 100) = 71
    const result = computeSkillMatchScore(
      ["s-react", "s-ts", "s-docker"],
      [react, typescript, nodejs, docker],
    );

    expect(result.matchedWeight).toBe(5);
    expect(result.totalWeight).toBe(7);
    expect(result.matchScore).toBe(71);
    expect(result.matchedSkills).toEqual(["Docker", "React", "TypeScript"]);
    expect(result.missingSkills).toEqual(["Node.js"]);
  });

  it("Case 3: Zero match returns 0% and lists required missing skills before preferred", () => {
    const result = computeSkillMatchScore(["s-python"], [docker, react, typescript]);

    expect(result.matchScore).toBe(0);
    expect(result.matchedWeight).toBe(0);
    expect(result.totalWeight).toBe(5);
    expect(result.matchedSkills).toEqual([]);
    // Required skills ("React", "TypeScript") precede preferred ("Docker")
    expect(result.missingSkills).toEqual(["React", "TypeScript", "Docker"]);
  });

  it("Case 4: Group with no declared skills returns null matchScore and 'Chưa đủ dữ liệu'", () => {
    const result = computeSkillMatchScore(["s-react", "s-ts"], []);

    expect(result).toEqual({
      matchScore: null,
      matchedWeight: 0,
      totalWeight: 0,
      matchedSkills: [],
      missingSkills: [],
    });
    expect(formatMatchScoreLabel(result.matchScore)).toBe("Chưa đủ dữ liệu");
  });

  it("Case 5: Deduplicates duplicate skill IDs on both user and group sides", () => {
    const duplicatePreferredReact: GroupSkillRequirementInput = {
      skillId: "s-react",
      name: "React",
      requirementLevel: "preferred",
      isActive: true,
    };

    // Required React (2) overrides preferred React (1); duplicate user IDs counted once
    const result = computeSkillMatchScore(
      ["s-react", "s-react", "s-docker", "s-docker"],
      [duplicatePreferredReact, react, docker, docker],
    );

    expect(result.totalWeight).toBe(3);
    expect(result.matchedWeight).toBe(3);
    expect(result.matchScore).toBe(100);
    expect(result.matchedSkills).toEqual(["Docker", "React"]);
  });

  it("Case 6: Ignores inactive skills for both user and group requirements", () => {
    const inactiveSkill: GroupSkillRequirementInput = {
      skillId: "s-legacy",
      name: "Flash",
      requirementLevel: "required",
      isActive: false,
    };

    const result = computeSkillMatchScore(
      [
        { skillId: "s-react", isActive: true },
        { skillId: "s-legacy", isActive: false },
        { skillId: "s-ts", isActive: false },
      ],
      [react, typescript, inactiveSkill],
    );

    // Only active group skills: React (2) + TypeScript (2) = 4
    // User active skills: React (2) (inactive TypeScript & Flash ignored)
    expect(result.totalWeight).toBe(4);
    expect(result.matchedWeight).toBe(2);
    expect(result.matchScore).toBe(50);
    expect(result.matchedSkills).toEqual(["React"]);
    expect(result.missingSkills).toEqual(["TypeScript"]);

    // If all group skills are inactive -> totalWeight = 0 -> null
    const allInactive = computeSkillMatchScore(["s-legacy"], [inactiveSkill]);
    expect(allInactive.matchScore).toBeNull();
  });

  it("Orders recommendations by matchScore DESC NULLS LAST, updatedAt DESC, id ASC", () => {
    const ranked = rankRecommendedGroups([
      { id: "group-b", matchScore: null, updatedAt: "2026-12-03T10:00:00Z" },
      { id: "group-c", matchScore: 71, updatedAt: "2026-12-02T10:00:00Z" },
      { id: "group-a", matchScore: 71, updatedAt: "2026-12-03T10:00:00Z" },
      { id: "group-d", matchScore: 100, updatedAt: "2026-12-01T10:00:00Z" },
      { id: "group-0", matchScore: 71, updatedAt: "2026-12-03T10:00:00Z" },
    ]);

    expect(ranked.map((g) => g.id)).toEqual([
      "group-d", // 100%
      "group-0", // 71%, newest, id "group-0" < "group-a"
      "group-a", // 71%, newest
      "group-c", // 71%, older
      "group-b", // null last
    ]);
  });

  it("Enforces explicit 2:1 weights and excludes full, unapproved, closed, and already-member groups (Wave 3 Sec 5.5)", () => {
    expect(REQUIRED_SKILL_WEIGHT).toBe(2);
    expect(PREFERRED_SKILL_WEIGHT).toBe(1);

    // Weight verification: 1 required (2) matched vs 1 required (2) + 1 preferred (1) => 2/3 = 67%
    const requiredOnlyMatch = computeSkillMatchScore(["s-react"], [react, docker]);
    expect(requiredOnlyMatch.matchedWeight).toBe(2);
    expect(requiredOnlyMatch.totalWeight).toBe(3);
    expect(requiredOnlyMatch.matchScore).toBe(67);

    // Weight verification: 1 preferred (1) matched vs 1 required (2) + 1 preferred (1) => 1/3 = 33%
    const preferredOnlyMatch = computeSkillMatchScore(["s-docker"], [react, docker]);
    expect(preferredOnlyMatch.matchedWeight).toBe(1);
    expect(preferredOnlyMatch.totalWeight).toBe(3);
    expect(preferredOnlyMatch.matchScore).toBe(33);

    const currentUser = "u-student-1";
    const candidates: Array<EligibleGroupCandidate & { label: string }> = [
      {
        id: "g-eligible",
        label: "Eligible approved & recruiting with open slot",
        moderationStatus: "approved",
        operationalStatus: "recruiting",
        currentMemberCount: 2,
        maxMembers: 4,
        activeMemberIds: ["u-leader-1", "u-member-2"],
      },
      {
        id: "g-full-count",
        label: "Full group excluded (currentMemberCount >= maxMembers)",
        moderationStatus: "approved",
        operationalStatus: "recruiting",
        currentMemberCount: 4,
        maxMembers: 4,
        activeMemberIds: ["u-leader-1", "u-m2", "u-m3", "u-m4"],
      },
      {
        id: "g-full-status",
        label: "Full group excluded (operationalStatus === 'full')",
        moderationStatus: "approved",
        operationalStatus: "full",
        currentMemberCount: 4,
        maxMembers: 4,
        activeMemberIds: ["u-leader-1"],
      },
      {
        id: "g-pending",
        label: "Unapproved pending group excluded",
        moderationStatus: "pending",
        operationalStatus: "recruiting",
        currentMemberCount: 1,
        maxMembers: 4,
        activeMemberIds: ["u-leader-1"],
      },
      {
        id: "g-rejected",
        label: "Unapproved rejected group excluded",
        moderationStatus: "rejected",
        operationalStatus: "recruiting",
        currentMemberCount: 1,
        maxMembers: 4,
        activeMemberIds: ["u-leader-1"],
      },
      {
        id: "g-hidden",
        label: "Unapproved hidden group excluded",
        moderationStatus: "hidden",
        operationalStatus: "recruiting",
        currentMemberCount: 1,
        maxMembers: 4,
        activeMemberIds: ["u-leader-1"],
      },
      {
        id: "g-closed",
        label: "Closed group excluded",
        moderationStatus: "approved",
        operationalStatus: "closed",
        currentMemberCount: 2,
        maxMembers: 4,
        activeMemberIds: ["u-leader-1"],
      },
      {
        id: "g-cancelled",
        label: "Cancelled group excluded",
        moderationStatus: "approved",
        operationalStatus: "cancelled",
        currentMemberCount: 1,
        maxMembers: 4,
        activeMemberIds: ["u-leader-1"],
      },
      {
        id: "g-already-member",
        label: "Already-member group excluded",
        moderationStatus: "approved",
        operationalStatus: "recruiting",
        currentMemberCount: 2,
        maxMembers: 4,
        activeMemberIds: ["u-leader-1", currentUser],
      },
    ];

    const eligible = filterEligibleRecommendedGroups(candidates, currentUser);
    expect(eligible.map((g) => g.id)).toEqual(["g-eligible"]);
  });
});
