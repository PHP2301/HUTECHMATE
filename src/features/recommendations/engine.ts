import type {
  ModerationStatus,
  ProjectGroupStatus,
  SkillRequirementLevel,
} from "@/types/database";

export type UserSkillInput =
  | string
  | {
      skillId: string;
      isActive?: boolean;
    };

export interface GroupSkillRequirementInput {
  skillId: string;
  name: string;
  requirementLevel: SkillRequirementLevel;
  isActive?: boolean;
}

export interface SkillMatchResult {
  matchScore: number | null;
  matchedWeight: number;
  totalWeight: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export interface RankableRecommendedGroup {
  id: string;
  matchScore: number | null;
  updatedAt: string;
}

export interface EligibleGroupCandidate {
  id: string;
  moderationStatus: ModerationStatus;
  operationalStatus: ProjectGroupStatus;
  currentMemberCount: number;
  maxMembers: number;
  activeMemberIds: ReadonlyArray<string>;
}

export const REQUIRED_SKILL_WEIGHT = 2;
export const PREFERRED_SKILL_WEIGHT = 1;

function getRequirementWeight(level: SkillRequirementLevel): number {
  return level === "required" ? REQUIRED_SKILL_WEIGHT : PREFERRED_SKILL_WEIGHT;
}

function compareStringsAsc(a: string, b: string): number {
  return a.localeCompare(b, "vi");
}

/**
 * Pure deterministic skill-matching scoring engine (no LLM/AI APIs).
 * Mirrors PostgreSQL `public.get_recommended_project_groups` 1:1:
 * - Active skills only (`isActive !== false`)
 * - Deduplicated by `skillId` (required overrides preferred if duplicated)
 * - Weights: required = 2, preferred = 1
 * - Returns `matchScore = null` when `totalWeight === 0` (UI displays "Chưa đủ dữ liệu")
 */
export function computeSkillMatchScore(
  userSkills: ReadonlyArray<UserSkillInput>,
  groupRequirements: ReadonlyArray<GroupSkillRequirementInput>,
): SkillMatchResult {
  const activeUserSkillIds = new Set<string>();
  for (const item of userSkills) {
    if (typeof item === "string") {
      if (item.trim()) {
        activeUserSkillIds.add(item);
      }
    } else if (item.isActive !== false && item.skillId.trim()) {
      activeUserSkillIds.add(item.skillId);
    }
  }

  // Deduplicate group requirements by skillId; 'required' takes precedence over 'preferred'
  const deduplicatedReqs = new Map<
    string,
    { skillId: string; name: string; requirementLevel: SkillRequirementLevel }
  >();

  for (const req of groupRequirements) {
    if (req.isActive === false || !req.skillId.trim()) {
      continue;
    }
    const existing = deduplicatedReqs.get(req.skillId);
    if (!existing) {
      deduplicatedReqs.set(req.skillId, {
        skillId: req.skillId,
        name: req.name,
        requirementLevel: req.requirementLevel,
      });
    } else if (
      existing.requirementLevel === "preferred" &&
      req.requirementLevel === "required"
    ) {
      deduplicatedReqs.set(req.skillId, {
        skillId: req.skillId,
        name: req.name,
        requirementLevel: "required",
      });
    }
  }

  let totalWeight = 0;
  let matchedWeight = 0;
  const matchedEntries: Array<{ name: string }> = [];
  const missingEntries: Array<{
    name: string;
    requirementLevel: SkillRequirementLevel;
  }> = [];

  for (const req of deduplicatedReqs.values()) {
    const weight = getRequirementWeight(req.requirementLevel);
    totalWeight += weight;

    if (activeUserSkillIds.has(req.skillId)) {
      matchedWeight += weight;
      matchedEntries.push({ name: req.name });
    } else {
      missingEntries.push({
        name: req.name,
        requirementLevel: req.requirementLevel,
      });
    }
  }

  matchedEntries.sort((a, b) => compareStringsAsc(a.name, b.name));
  missingEntries.sort((a, b) => {
    if (a.requirementLevel !== b.requirementLevel) {
      return a.requirementLevel === "required" ? -1 : 1;
    }
    return compareStringsAsc(a.name, b.name);
  });

  const matchScore =
    totalWeight === 0 ? null : Math.round((matchedWeight / totalWeight) * 100);

  return {
    matchScore,
    matchedWeight,
    totalWeight,
    matchedSkills: matchedEntries.map((entry) => entry.name),
    missingSkills: missingEntries.map((entry) => entry.name),
  };
}

/**
 * Deterministic ordering mirroring SQL:
 * `match_score DESC NULLS LAST, updated_at DESC, id ASC`
 */
export function rankRecommendedGroups<T extends RankableRecommendedGroup>(
  groups: ReadonlyArray<T>,
): T[] {
  return [...groups].sort((a, b) => {
    if (a.matchScore === null && b.matchScore !== null) {
      return 1;
    }
    if (a.matchScore !== null && b.matchScore === null) {
      return -1;
    }
    if (a.matchScore !== null && b.matchScore !== null && a.matchScore !== b.matchScore) {
      return b.matchScore - a.matchScore;
    }

    const timeA = Date.parse(a.updatedAt);
    const timeB = Date.parse(b.updatedAt);
    if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
      return timeB - timeA;
    }
    if (a.updatedAt !== b.updatedAt) {
      return b.updatedAt.localeCompare(a.updatedAt);
    }

    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/**
 * Filters candidate project groups using the exact same eligibility rules as
 * PostgreSQL `public.get_recommended_project_groups`:
 * - `moderationStatus === "approved"` (excludes pending/rejected/hidden)
 * - `operationalStatus === "recruiting"` (excludes full/closed/cancelled)
 * - `currentMemberCount < maxMembers` (excludes full groups)
 * - `userId` is not an active member of the group
 */
export function filterEligibleRecommendedGroups<T extends EligibleGroupCandidate>(
  groups: ReadonlyArray<T>,
  userId: string,
): T[] {
  return groups.filter(
    (group) =>
      group.moderationStatus === "approved" &&
      group.operationalStatus === "recruiting" &&
      group.currentMemberCount < group.maxMembers &&
      !group.activeMemberIds.includes(userId),
  );
}

/**
 * Explains match score strictly in terms of skill coverage, never as success probability.
 */
export function formatMatchScoreLabel(matchScore: number | null): string {
  if (matchScore === null) {
    return "Chưa đủ dữ liệu";
  }
  return `${matchScore}% phù hợp kỹ năng`;
}
