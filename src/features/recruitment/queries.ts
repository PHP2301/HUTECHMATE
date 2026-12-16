import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeVietnameseText } from "@/lib/security/vietnamese";
import type {
  ModerationStatus,
  ProjectType,
  RecruitmentPostType,
} from "@/types/database";
import type { RecruitmentPostItem } from "@/types/domain";
import {
  recruitmentFilterSchema,
  type RecruitmentFilterInput,
} from "./schemas";

export interface RecruitmentPostListResult {
  items: RecruitmentPostItem[];
  total: number;
  page: number;
  pageSize: number;
}

interface RawRecruitmentPostRow {
  id: string;
  author_id: string;
  post_type: RecruitmentPostType;
  project_group_id: string | null;
  major_id: string | null;
  project_type: ProjectType;
  title: string;
  content: string;
  desired_roles: string[];
  moderation_status: ModerationStatus;
  is_open: boolean;
  rejection_reason: string | null;
  created_at: string;
  profiles: { display_name: string } | { display_name: string }[] | null;
  project_groups: { title: string } | { title: string }[] | null;
  majors: { name: string } | { name: string }[] | null;
}

function pickOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function mapRecruitmentPostRow(row: RawRecruitmentPostRow): RecruitmentPostItem {
  const author = pickOne(row.profiles);
  const group = pickOne(row.project_groups);
  const major = pickOne(row.majors);

  return {
    id: row.id,
    authorId: row.author_id,
    authorName: author?.display_name ?? "Sinh viên",
    postType: row.post_type,
    projectGroupId: row.project_group_id,
    projectGroupTitle: group?.title ?? null,
    majorId: row.major_id,
    majorName: major?.name ?? null,
    projectType: row.project_type,
    title: row.title,
    content: row.content,
    desiredRoles: row.desired_roles ?? [],
    moderationStatus: row.moderation_status,
    isOpen: row.is_open,
    rejectionReason: row.rejection_reason,
    createdAt: row.created_at,
  };
}

export async function listRecruitmentPosts(
  rawFilter: Partial<RecruitmentFilterInput> = {},
  currentUserId?: string,
): Promise<RecruitmentPostListResult> {
  const parsed = recruitmentFilterSchema.safeParse(rawFilter);
  const filter = parsed.success
    ? parsed.data
    : {
        query: "",
        postType: undefined,
        projectType: undefined,
        majorId: undefined,
        onlyOpen: true,
        page: 1,
        pageSize: 20,
      };

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { items: [], total: 0, page: filter.page, pageSize: filter.pageSize };
  }

  let queryBuilder = supabase
    .from("recruitment_posts")
    .select(
      currentUserId
        ? "id, author_id, post_type, project_group_id, major_id, project_type, title, content, desired_roles, moderation_status, is_open, rejection_reason, created_at, profiles!recruitment_posts_author_id_fkey(display_name), project_groups(title), majors(name)"
        : "id, author_id, post_type, project_group_id, major_id, project_type, title, content, desired_roles, moderation_status, is_open, rejection_reason, created_at, project_groups(title), majors(name)",
    )
    .eq("moderation_status", "approved")
    .order("created_at", { ascending: false });

  const normalizedQuery = normalizeVietnameseText(filter.query);
  if (normalizedQuery) {
    queryBuilder = queryBuilder.ilike("search_text", `%${normalizedQuery}%`);
  }
  if (filter.postType) {
    queryBuilder = queryBuilder.eq("post_type", filter.postType);
  }
  if (filter.projectType) {
    queryBuilder = queryBuilder.eq("project_type", filter.projectType);
  }
  if (filter.majorId) {
    queryBuilder = queryBuilder.eq("major_id", filter.majorId);
  }
  if (filter.onlyOpen) {
    queryBuilder = queryBuilder.eq("is_open", true);
  }

  const { data, error } = await queryBuilder;
  if (error || !data) {
    return { items: [], total: 0, page: filter.page, pageSize: filter.pageSize };
  }

  const mapped = (data as unknown as RawRecruitmentPostRow[]).map(mapRecruitmentPostRow);
  const start = (filter.page - 1) * filter.pageSize;
  const paged = mapped.slice(start, start + filter.pageSize);

  return {
    items: paged,
    total: mapped.length,
    page: filter.page,
    pageSize: filter.pageSize,
  };
}

export async function listMyRecruitmentPosts(
  userId: string,
): Promise<RecruitmentPostItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("recruitment_posts")
    .select(
      "id, author_id, post_type, project_group_id, major_id, project_type, title, content, desired_roles, moderation_status, is_open, rejection_reason, created_at, profiles!recruitment_posts_author_id_fkey(display_name), project_groups(title), majors(name)",
    )
    .eq("author_id", userId)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return (data as unknown as RawRecruitmentPostRow[]).map(mapRecruitmentPostRow);
}
