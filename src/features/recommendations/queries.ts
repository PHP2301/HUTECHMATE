import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ModerationStatus,
  ProjectGroupStatus,
  ProjectType,
  SkillCategory,
  SkillRequirementLevel,
} from "@/types/database";
import type { ProjectGroupListItem, ProjectGroupSkillTag } from "@/types/domain";

export const recommendationFilterSchema = z.object({
  projectType: z
    .union([z.enum(["specialized", "graduation"]), z.literal("all"), z.literal(""), z.undefined()])
    .optional()
    .transform((val) => (val && val !== "all" ? (val as ProjectType) : undefined)),
  majorId: z
    .union([z.string().uuid(), z.literal("all"), z.literal(""), z.undefined()])
    .optional()
    .transform((val) => (val && val !== "all" ? val : undefined)),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type RecommendationFilterInput = z.input<typeof recommendationFilterSchema>;

interface RpcRecommendedGroupRow {
  project_group_id: string;
  title: string;
  project_type: ProjectType;
  major_id: string;
  major_name: string;
  summary: string;
  max_members: number;
  current_member_count: number;
  recruiting_roles: string[];
  recruitment_deadline: string | null;
  updated_at: string;
  match_score: number | null;
  matched_weight: number;
  total_weight: number;
  matched_skill_names: string[];
  missing_skill_names: string[];
}

interface HydratedProjectMetaRow {
  id: string;
  term_id: string;
  leader_id: string;
  moderation_status: ModerationStatus;
  operational_status: ProjectGroupStatus;
  rejection_reason: string | null;
  academic_terms: { name: string } | { name: string }[] | null;
  profiles: { display_name: string } | { display_name: string }[] | null;
  project_required_skills: Array<{
    requirement_level: SkillRequirementLevel;
    skills:
      | { id: string; name: string; category: SkillCategory; is_active: boolean }
      | { id: string; name: string; category: SkillCategory; is_active: boolean }[]
      | null;
  }> | null;
}

function pickOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

export async function getRecommendedProjectGroups(
  rawFilter: Partial<RecommendationFilterInput> = {},
): Promise<ProjectGroupListItem[]> {
  const parsed = recommendationFilterSchema.safeParse(rawFilter);
  const filter = parsed.success
    ? parsed.data
    : { projectType: undefined, majorId: undefined, page: 1, pageSize: 20 };

  const user = await getVerifiedUser();
  if (!user) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const offset = (filter.page - 1) * filter.pageSize;
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "get_recommended_project_groups",
    {
      p_user_id: user.userId,
      p_project_type: filter.projectType ?? null,
      p_major_id: filter.majorId ?? null,
      p_limit: filter.pageSize,
      p_offset: offset,
    },
  );

  if (rpcError || !rpcData) {
    return [];
  }

  const rpcRows = rpcData as RpcRecommendedGroupRow[];
  if (rpcRows.length === 0) {
    return [];
  }

  const groupIds = rpcRows.map((row) => row.project_group_id);
  const { data: metaRows } = await supabase
    .from("project_groups")
    .select(
      "id, term_id, leader_id, moderation_status, operational_status, rejection_reason, academic_terms(name), profiles!project_groups_leader_id_fkey(display_name), project_required_skills(requirement_level, skills(id, name, category, is_active))",
    )
    .in("id", groupIds);

  const metaById = new Map<string, HydratedProjectMetaRow>();
  for (const row of (metaRows ?? []) as unknown as HydratedProjectMetaRow[]) {
    metaById.set(row.id, row);
  }

  return rpcRows.map((row) => {
    const meta = metaById.get(row.project_group_id);
    const term = pickOne(meta?.academic_terms);
    const leader = pickOne(meta?.profiles);
    const skills: ProjectGroupSkillTag[] = (meta?.project_required_skills ?? [])
      .map((entry) => {
        const skill = pickOne(entry.skills);
        if (!skill || !skill.is_active) {
          return null;
        }
        return {
          skillId: skill.id,
          name: skill.name,
          category: skill.category,
          requirementLevel: entry.requirement_level,
        };
      })
      .filter((item): item is ProjectGroupSkillTag => item !== null);

    return {
      id: row.project_group_id,
      title: row.title,
      projectType: row.project_type,
      majorId: row.major_id,
      majorName: row.major_name,
      termId: meta?.term_id ?? "",
      termName: term?.name ?? "",
      leaderId: meta?.leader_id ?? "",
      leaderName: leader?.display_name ?? "Trưởng nhóm",
      summary: row.summary,
      recruitingRoles: row.recruiting_roles ?? [],
      maxMembers: row.max_members,
      currentMemberCount: row.current_member_count,
      recruitmentDeadline: row.recruitment_deadline,
      moderationStatus: meta?.moderation_status ?? "approved",
      operationalStatus: meta?.operational_status ?? "recruiting",
      rejectionReason: meta?.rejection_reason ?? null,
      skills,
      matchScore: row.match_score,
      matchedSkills: row.matched_skill_names ?? [],
      missingSkills: row.missing_skill_names ?? [],
      updatedAt: row.updated_at,
    };
  });
}
