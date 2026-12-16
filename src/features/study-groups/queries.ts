import { createSupabaseServerClient } from "@/lib/supabase/server";
import { paginateItems } from "@/lib/utils/pagination";
import { matchesVietnameseQuery } from "@/lib/security/vietnamese";
import type {
  ModerationStatus,
  StudyDemandReason,
  StudyGroupStatus,
} from "@/types/database";
import type { StudyGroupListItem } from "@/types/domain";
import { studyGroupFilterSchema, type StudyGroupFilterInput } from "./schemas";

export interface StudyGroupListResult {
  items: StudyGroupListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface StudyGroupMemberItem {
  userId: string;
  displayName: string;
  demandReason: StudyDemandReason;
  joinedAt: string;
}

export interface StudyGroupDetailResult {
  group: StudyGroupListItem;
  members: StudyGroupMemberItem[];
  conversationId: string | null;
}

interface RawStudyGroupQueryRow {
  id: string;
  course_id: string;
  term_id: string;
  creator_id: string;
  title: string;
  demand_reason: StudyDemandReason;
  description: string | null;
  target_size: number;
  max_size: number;
  moderation_status: ModerationStatus;
  operational_status: StudyGroupStatus;
  rejection_reason: string | null;
  created_at: string;
  courses: { code: string; name: string; credits: number } | { code: string; name: string; credits: number }[] | null;
  academic_terms: { name: string } | { name: string }[] | null;
  profiles: { display_name: string } | { display_name: string }[] | null;
  study_group_members: Array<{
    user_id: string;
    demand_reason: StudyDemandReason;
    joined_at: string;
    profiles?: { display_name: string } | { display_name: string }[] | null;
  }> | null;
}

function pickOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function mapStudyGroupRow(
  row: RawStudyGroupQueryRow,
  currentUserId?: string,
): StudyGroupListItem {
  const course = pickOne(row.courses);
  const term = pickOne(row.academic_terms);
  const creator = pickOne(row.profiles);
  const members = row.study_group_members ?? [];

  return {
    id: row.id,
    courseId: row.course_id,
    courseCode: course?.code ?? "",
    courseName: course?.name ?? "",
    courseCredits: course?.credits ?? 0,
    termId: row.term_id,
    termName: term?.name ?? "",
    creatorId: row.creator_id,
    creatorName: creator?.display_name ?? "Sinh viên",
    title: row.title,
    demandReason: row.demand_reason,
    description: row.description,
    targetSize: row.target_size,
    maxSize: row.max_size,
    memberCount: members.length,
    moderationStatus: row.moderation_status,
    operationalStatus: row.operational_status,
    rejectionReason: row.rejection_reason,
    isJoined: currentUserId ? members.some((m) => m.user_id === currentUserId) : false,
    createdAt: row.created_at,
  };
}

export async function listStudyGroups(
  rawFilter: Partial<StudyGroupFilterInput> = {},
  currentUserId?: string,
  allItems = false,
): Promise<StudyGroupListResult> {
  const parsed = studyGroupFilterSchema.safeParse(rawFilter);
  const filter = parsed.success
    ? parsed.data
    : {
        query: "",
        courseId: undefined,
        demandReason: undefined,
        status: undefined,
        page: 1,
        pageSize: studyGroupFilterSchema.shape.pageSize.catch(20).parse(rawFilter.pageSize),
      };

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { items: [], total: 0, page: filter.page, pageSize: filter.pageSize };
  }

  let queryBuilder = supabase
    .from("study_groups")
    .select(
      currentUserId
        ? "id, course_id, term_id, creator_id, title, demand_reason, description, target_size, max_size, moderation_status, operational_status, rejection_reason, created_at, courses(code, name, credits), academic_terms(name), profiles!study_groups_creator_id_fkey(display_name), study_group_members(user_id, demand_reason, joined_at)"
        : "id, course_id, term_id, creator_id, title, demand_reason, description, target_size, max_size, moderation_status, operational_status, rejection_reason, created_at, courses(code, name, credits), academic_terms(name), study_group_members(user_id, demand_reason, joined_at)",
    )
    .eq("moderation_status", "approved")
    .order("created_at", { ascending: false });

  if (filter.courseId) {
    queryBuilder = queryBuilder.eq("course_id", filter.courseId);
  }
  if (filter.demandReason) {
    queryBuilder = queryBuilder.eq("demand_reason", filter.demandReason);
  }
  if (filter.status) {
    queryBuilder = queryBuilder.eq("operational_status", filter.status);
  }

  const { data, error } = await queryBuilder;
  if (error || !data) {
    return { items: [], total: 0, page: filter.page, pageSize: filter.pageSize };
  }

  const mapped = (data as unknown as RawStudyGroupQueryRow[]).map((row) =>
    mapStudyGroupRow(row, currentUserId),
  );

  const filtered = filter.query
    ? mapped.filter((item) =>
        matchesVietnameseQuery(
          `${item.title} ${item.courseCode} ${item.courseName}`,
          filter.query,
        ),
      )
    : mapped;

  return paginateItems(filtered, filter.page, allItems ? Math.max(1, filtered.length) : filter.pageSize);
}

export async function getStudyGroupById(
  groupId: string,
  currentUserId?: string,
): Promise<StudyGroupDetailResult | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("study_groups")
    .select(
      currentUserId
        ? "id, course_id, term_id, creator_id, title, demand_reason, description, target_size, max_size, moderation_status, operational_status, rejection_reason, created_at, courses(code, name, credits), academic_terms(name), profiles!study_groups_creator_id_fkey(display_name), study_group_members(user_id, demand_reason, joined_at, profiles(display_name))"
        : "id, course_id, term_id, creator_id, title, demand_reason, description, target_size, max_size, moderation_status, operational_status, rejection_reason, created_at, courses(code, name, credits), academic_terms(name), study_group_members(user_id, demand_reason, joined_at)",
    )
    .eq("id", groupId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const row = data as unknown as RawStudyGroupQueryRow;
  const group = mapStudyGroupRow(row, currentUserId);
  const members: StudyGroupMemberItem[] = (row.study_group_members ?? []).map((m) => ({
    userId: m.user_id,
    displayName: pickOne(m.profiles)?.display_name ?? "Sinh viên",
    demandReason: m.demand_reason,
    joinedAt: m.joined_at,
  }));

  let conversationId: string | null = null;
  if (currentUserId && group.isJoined && group.moderationStatus === "approved") {
    const { data: convData } = await supabase
      .from("conversations")
      .select("id")
      .eq("study_group_id", group.id)
      .maybeSingle();
    conversationId = (convData as { id: string } | null)?.id ?? null;
  }

  return { group, members, conversationId };
}

export async function listMyStudyGroups(userId: string): Promise<StudyGroupListItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const { data: memberRows } = await supabase
    .from("study_group_members")
    .select("study_group_id")
    .eq("user_id", userId);

  const memberGroupIds = ((memberRows ?? []) as Array<{ study_group_id: string }>).map(
    (r) => r.study_group_id,
  );

  let query = supabase
    .from("study_groups")
    .select(
      "id, course_id, term_id, creator_id, title, demand_reason, description, target_size, max_size, moderation_status, operational_status, rejection_reason, created_at, courses(code, name, credits), academic_terms(name), profiles!study_groups_creator_id_fkey(display_name), study_group_members(user_id, demand_reason, joined_at)",
    )
    .order("created_at", { ascending: false });

  if (memberGroupIds.length > 0) {
    query = query.or(`creator_id.eq.${userId},id.in.(${memberGroupIds.join(",")})`);
  } else {
    query = query.eq("creator_id", userId);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  return (data as unknown as RawStudyGroupQueryRow[]).map((row) =>
    mapStudyGroupRow(row, userId),
  );
}
