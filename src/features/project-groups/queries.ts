import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeVietnameseText } from "@/lib/security/vietnamese";
import type {
  JoinRequestStatus,
  ModerationStatus,
  ProjectGroupStatus,
  ProjectMemberRole,
  ProjectType,
  SkillCategory,
  SkillRequirementLevel,
} from "@/types/database";
import type {
  JoinRequestItem,
  ProjectGroupListItem,
  ProjectGroupSkillTag,
} from "@/types/domain";
import { computeSkillMatchScore, rankRecommendedGroups } from "@/features/recommendations/engine";
import {
  projectGroupFilterSchema,
  vietnamDate,
  type ProjectGroupFilterInput,
} from "./schemas";

export interface ProjectGroupListResult {
  items: ProjectGroupListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProjectGroupMemberDetail {
  userId: string;
  displayName: string;
  memberRole: ProjectMemberRole;
  positionLabel: string | null;
  joinedAt: string;
}

export interface ProjectGroupDetailResult {
  group: ProjectGroupListItem;
  members: ProjectGroupMemberDetail[];
  joinRequests: JoinRequestItem[];
  myPendingRequestId: string | null;
  isActiveMember: boolean;
  isLeader: boolean;
  conversationId: string | null;
}

export interface MyProjectGroupsResult {
  groups: ProjectGroupListItem[];
  incomingRequests: JoinRequestItem[];
  outgoingRequests: JoinRequestItem[];
}

interface RawProjectGroupRow {
  id: string;
  title: string;
  project_type: ProjectType;
  major_id: string;
  term_id: string;
  leader_id: string;
  summary: string;
  recruiting_roles: string[];
  max_members: number;
  recruitment_deadline: string | null;
  moderation_status: ModerationStatus;
  operational_status: ProjectGroupStatus;
  rejection_reason: string | null;
  updated_at: string;
  majors: { name: string } | { name: string }[] | null;
  academic_terms: { name: string } | { name: string }[] | null;
  profiles: { display_name: string } | { display_name: string }[] | null;
  project_group_members: Array<{
    user_id: string;
    member_role: ProjectMemberRole;
    position_label: string | null;
    joined_at: string;
    left_at: string | null;
    removed_at: string | null;
    profiles?: { display_name: string } | { display_name: string }[] | null;
  }> | null;
  project_required_skills: Array<{
    requirement_level: SkillRequirementLevel;
    skills:
      | { id: string; name: string; category: SkillCategory; is_active: boolean }
      | { id: string; name: string; category: SkillCategory; is_active: boolean }[]
      | null;
  }> | null;
}

interface RawJoinRequestRow {
  id: string;
  project_group_id: string;
  applicant_id: string;
  desired_role: string;
  message: string;
  status: JoinRequestStatus;
  created_at: string;
  project_groups: { title: string } | { title: string }[] | null;
  profiles:
    | {
        display_name: string;
        majors?: { name: string } | { name: string }[] | null;
        user_skills?: Array<{
          skills: { name: string; is_active: boolean } | { name: string; is_active: boolean }[] | null;
        }> | null;
      }
    | Array<{
        display_name: string;
        majors?: { name: string } | { name: string }[] | null;
        user_skills?: Array<{
          skills: { name: string; is_active: boolean } | { name: string; is_active: boolean }[] | null;
        }> | null;
      }>
    | null;
}

function pickOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function mapProjectGroupRow(
  row: RawProjectGroupRow,
  userSkillIds?: ReadonlyArray<string>,
): ProjectGroupListItem {
  const major = pickOne(row.majors);
  const term = pickOne(row.academic_terms);
  const leader = pickOne(row.profiles);
  const activeMembers = (row.project_group_members ?? []).filter(
    (m) => m.left_at === null && m.removed_at === null,
  );

  const skills: ProjectGroupSkillTag[] = (row.project_required_skills ?? [])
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

  const matchResult = userSkillIds
    ? computeSkillMatchScore(
        userSkillIds,
        skills.map((s) => ({
          skillId: s.skillId,
          name: s.name,
          requirementLevel: s.requirementLevel,
          isActive: true,
        })),
      )
    : null;

  return {
    id: row.id,
    title: row.title,
    projectType: row.project_type,
    majorId: row.major_id,
    majorName: major?.name ?? "",
    termId: row.term_id,
    termName: term?.name ?? "",
    leaderId: row.leader_id,
    leaderName: leader?.display_name ?? "Trưởng nhóm",
    summary: row.summary,
    recruitingRoles: row.recruiting_roles ?? [],
    maxMembers: row.max_members,
    currentMemberCount: Math.max(activeMembers.length, 1),
    recruitmentDeadline: row.recruitment_deadline,
    moderationStatus: row.moderation_status,
    operationalStatus: row.operational_status === "recruiting" && row.recruitment_deadline && row.recruitment_deadline < vietnamDate()
      ? "closed" : row.operational_status,
    rejectionReason: row.rejection_reason,
    skills,
    matchScore: matchResult ? matchResult.matchScore : null,
    matchedSkills: matchResult ? matchResult.matchedSkills : [],
    missingSkills: matchResult ? matchResult.missingSkills : [],
    updatedAt: row.updated_at,
  };
}

function mapJoinRequestRow(row: RawJoinRequestRow): JoinRequestItem {
  const group = pickOne(row.project_groups);
  const profile = pickOne(row.profiles);
  const major = pickOne(profile?.majors);
  const applicantSkills = (profile?.user_skills ?? [])
    .map((us) => pickOne(us.skills))
    .filter((s): s is { name: string; is_active: boolean } => Boolean(s && s.is_active))
    .map((s) => s.name);

  return {
    id: row.id,
    projectGroupId: row.project_group_id,
    projectGroupTitle: group?.title ?? "",
    applicantId: row.applicant_id,
    applicantName: profile?.display_name ?? "Sinh viên",
    applicantMajor: major?.name ?? null,
    applicantSkills,
    desiredRole: row.desired_role,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  };
}

async function getUserActiveSkillIds(userId: string): Promise<string[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("user_skills")
    .select("skill_id, skills(is_active)")
    .eq("user_id", userId);

  return ((data ?? []) as unknown as Array<{
    skill_id: string;
    skills: { is_active: boolean } | { is_active: boolean }[] | null;
  }>)
    .filter((row) => pickOne(row.skills)?.is_active !== false)
    .map((row) => row.skill_id);
}

export async function listProjectGroups(
  rawFilter: Partial<ProjectGroupFilterInput> = {},
  currentUserId?: string,
): Promise<ProjectGroupListResult> {
  const parsed = projectGroupFilterSchema.safeParse(rawFilter);
  const filter = parsed.success
    ? parsed.data
    : {
        query: "",
        projectType: undefined,
        majorId: undefined,
        skillId: undefined,
        role: "",
        recommended: false,
        onlyMissingSlots: false,
        onlyRecruiting: false,
        page: 1,
        pageSize: 20,
      };

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { items: [], total: 0, page: filter.page, pageSize: filter.pageSize };
  }

  let queryBuilder = supabase
    .from("project_groups")
    .select(
      currentUserId
        ? "id, title, project_type, major_id, term_id, leader_id, summary, recruiting_roles, max_members, recruitment_deadline, moderation_status, operational_status, rejection_reason, updated_at, majors(name), academic_terms(name), profiles!project_groups_leader_id_fkey(display_name), project_group_members(user_id, member_role, position_label, joined_at, left_at, removed_at), project_required_skills(requirement_level, skills(id, name, category, is_active))"
        : "id, title, project_type, major_id, term_id, leader_id, summary, recruiting_roles, max_members, recruitment_deadline, moderation_status, operational_status, rejection_reason, updated_at, majors(name), academic_terms(name), project_group_members(user_id, member_role, position_label, joined_at, left_at, removed_at), project_required_skills(requirement_level, skills(id, name, category, is_active))",
    )
    .eq("moderation_status", "approved")
    .order("updated_at", { ascending: false });

  const normalizedQuery = normalizeVietnameseText(filter.query);
  if (normalizedQuery) {
    queryBuilder = queryBuilder.ilike("search_text", `%${normalizedQuery}%`);
  }
  if (filter.projectType) {
    queryBuilder = queryBuilder.eq("project_type", filter.projectType);
  }
  if (filter.majorId) {
    queryBuilder = queryBuilder.eq("major_id", filter.majorId);
  }
  if (filter.onlyRecruiting || filter.onlyMissingSlots) {
    queryBuilder = queryBuilder.eq("operational_status", "recruiting")
      .or(`recruitment_deadline.is.null,recruitment_deadline.gte.${vietnamDate()}`);
  }

  const [{ data, error }, userSkillIds] = await Promise.all([
    queryBuilder,
    currentUserId ? getUserActiveSkillIds(currentUserId) : Promise.resolve(undefined),
  ]);

  if (error || !data) {
    return { items: [], total: 0, page: filter.page, pageSize: filter.pageSize };
  }

  const rows = data as unknown as RawProjectGroupRow[];
  const mapped = rows.map((row) => mapProjectGroupRow(row, userSkillIds));

  const normalizedRole = normalizeVietnameseText(filter.role);
  const filtered = mapped.filter((item, index) => {
    if (filter.recommended && currentUserId) {
      if (item.operationalStatus !== "recruiting" || item.currentMemberCount >= item.maxMembers || item.leaderId === currentUserId) return false;
      if (rows[index]?.project_group_members?.some((m) => m.user_id === currentUserId && !m.left_at && !m.removed_at)) return false;
    }
    if (filter.skillId && !item.skills.some((s) => s.skillId === filter.skillId)) {
      return false;
    }
    if (
      normalizedRole &&
      !item.recruitingRoles.some((r) =>
        normalizeVietnameseText(r).includes(normalizedRole),
      )
    ) {
      return false;
    }
    if (filter.onlyMissingSlots && item.currentMemberCount >= item.maxMembers) {
      return false;
    }
    return true;
  });

  const start = (filter.page - 1) * filter.pageSize;
  const sorted = filter.recommended && currentUserId ? rankRecommendedGroups(filtered) : filtered;
  const paged = sorted.slice(start, start + filter.pageSize);

  return {
    items: paged,
    total: filtered.length,
    page: filter.page,
    pageSize: filter.pageSize,
  };
}

export async function getProjectGroupById(
  groupId: string,
  currentUserId?: string,
): Promise<ProjectGroupDetailResult | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return null;
  }

  const [{ data, error }, userSkillIds] = await Promise.all([
    supabase
      .from("project_groups")
      .select(
        currentUserId
        ? "id, title, project_type, major_id, term_id, leader_id, summary, recruiting_roles, max_members, recruitment_deadline, moderation_status, operational_status, rejection_reason, updated_at, majors(name), academic_terms(name), profiles!project_groups_leader_id_fkey(display_name), project_group_members(user_id, member_role, position_label, joined_at, left_at, removed_at, profiles(display_name)), project_required_skills(requirement_level, skills(id, name, category, is_active))"
        : "id, title, project_type, major_id, term_id, leader_id, summary, recruiting_roles, max_members, recruitment_deadline, moderation_status, operational_status, rejection_reason, updated_at, majors(name), academic_terms(name), project_group_members(user_id, member_role, position_label, joined_at, left_at, removed_at), project_required_skills(requirement_level, skills(id, name, category, is_active))",
      )
      .eq("id", groupId)
      .maybeSingle(),
    currentUserId ? getUserActiveSkillIds(currentUserId) : Promise.resolve(undefined),
  ]);

  if (error || !data) {
    return null;
  }

  const row = data as unknown as RawProjectGroupRow;
  const group = mapProjectGroupRow(row, userSkillIds);
  const activeMembers: ProjectGroupMemberDetail[] = (row.project_group_members ?? [])
    .filter((m) => m.left_at === null && m.removed_at === null)
    .map((m) => ({
      userId: m.user_id,
      displayName: pickOne(m.profiles)?.display_name ?? "Sinh viên",
      memberRole: m.member_role,
      positionLabel: m.position_label,
      joinedAt: m.joined_at,
    }));

  const isLeader = Boolean(currentUserId && group.leaderId === currentUserId);
  const isActiveMember = Boolean(
    currentUserId && activeMembers.some((m) => m.userId === currentUserId),
  );

  let joinRequests: JoinRequestItem[] = [];
  let myPendingRequestId: string | null = null;

  if (currentUserId && (isLeader || !isActiveMember)) {
    const reqQuery = supabase
      .from("join_requests")
      .select(
        "id, project_group_id, applicant_id, desired_role, message, status, created_at, project_groups(title), profiles!join_requests_applicant_id_fkey(display_name, majors(name), user_skills(skills(name, is_active)))",
      )
      .eq("project_group_id", groupId)
      .order("created_at", { ascending: false });

    const { data: reqData } = isLeader
      ? await reqQuery
      : await reqQuery.eq("applicant_id", currentUserId).eq("status", "pending");

    const mappedRequests = ((reqData ?? []) as unknown as RawJoinRequestRow[]).map(
      mapJoinRequestRow,
    );
    if (isLeader) {
      joinRequests = mappedRequests;
    } else {
      myPendingRequestId = mappedRequests[0]?.id ?? null;
    }
  }

  let conversationId: string | null = null;
  if (currentUserId && isActiveMember) {
    const { data: convData } = await supabase
      .from("conversations")
      .select("id")
      .eq("project_group_id", groupId)
      .maybeSingle();
    conversationId = (convData as { id: string } | null)?.id ?? null;
  }

  return {
    group,
    members: activeMembers,
    joinRequests,
    myPendingRequestId,
    isActiveMember,
    isLeader,
    conversationId,
  };
}

export async function listMyProjectGroups(userId: string): Promise<MyProjectGroupsResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { groups: [], incomingRequests: [], outgoingRequests: [] };
  }

  const { data: membershipRows } = await supabase
    .from("project_group_members")
    .select("project_group_id")
    .eq("user_id", userId)
    .is("left_at", null)
    .is("removed_at", null);

  const memberGroupIds = ((membershipRows ?? []) as Array<{ project_group_id: string }>).map(
    (r) => r.project_group_id,
  );

  let groupsQuery = supabase
    .from("project_groups")
    .select(
      "id, title, project_type, major_id, term_id, leader_id, summary, recruiting_roles, max_members, recruitment_deadline, moderation_status, operational_status, rejection_reason, updated_at, majors(name), academic_terms(name), profiles!project_groups_leader_id_fkey(display_name), project_group_members(user_id, member_role, position_label, joined_at, left_at, removed_at), project_required_skills(requirement_level, skills(id, name, category, is_active))",
    )
    .order("updated_at", { ascending: false });

  if (memberGroupIds.length > 0) {
    groupsQuery = groupsQuery.or(`leader_id.eq.${userId},id.in.(${memberGroupIds.join(",")})`);
  } else {
    groupsQuery = groupsQuery.eq("leader_id", userId);
  }

  const [{ data: groupData }, { data: outgoingData }] = await Promise.all([
    groupsQuery,
    supabase
      .from("join_requests")
      .select(
        "id, project_group_id, applicant_id, desired_role, message, status, created_at, project_groups(title), profiles!join_requests_applicant_id_fkey(display_name)",
      )
      .eq("applicant_id", userId)
      .order("created_at", { ascending: false }),
  ]);

  const groups = ((groupData ?? []) as unknown as RawProjectGroupRow[]).map((row) =>
    mapProjectGroupRow(row),
  );
  const ledGroupIds = groups.filter((g) => g.leaderId === userId).map((g) => g.id);

  let incomingRequests: JoinRequestItem[] = [];
  if (ledGroupIds.length > 0) {
    const { data: incomingData } = await supabase
      .from("join_requests")
      .select(
        "id, project_group_id, applicant_id, desired_role, message, status, created_at, project_groups(title), profiles!join_requests_applicant_id_fkey(display_name, majors(name), user_skills(skills(name, is_active)))",
      )
      .in("project_group_id", ledGroupIds)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    incomingRequests = ((incomingData ?? []) as unknown as RawJoinRequestRow[]).map(
      mapJoinRequestRow,
    );
  }

  const outgoingRequests = ((outgoingData ?? []) as unknown as RawJoinRequestRow[]).map(
    mapJoinRequestRow,
  );

  return {
    groups,
    incomingRequests,
    outgoingRequests,
  };
}
