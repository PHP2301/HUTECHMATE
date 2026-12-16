import { createSupabaseServerClient } from "@/lib/supabase/server";
import { paginateItems } from "@/lib/utils/pagination";
import { normalizeVietnameseText } from "@/lib/security/vietnamese";
import type {
  CourseCategory,
  ModerationStatus,
  ProjectType,
  StudyDemandReason,
  StudyGroupStatus,
} from "@/types/database";
import type { CourseListItem, StudyGroupListItem } from "@/types/domain";
import {
  computeCatalogCreditSummary,
  type CatalogCreditSummary,
} from "./parser";
import { courseFilterSchema, type CourseFilterInput } from "./schemas";

export { computeCatalogCreditSummary, type CatalogCreditSummary };

export interface CourseListResult {
  items: CourseListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: CatalogCreditSummary;
}

export interface CourseDetailResult {
  course: CourseListItem;
  studyGroups: StudyGroupListItem[];
}

interface RawCourseDbRow {
  id: string;
  code: string;
  name: string;
  credits: number;
  recommended_semester: number | null;
  curriculum_version: string;
  category: CourseCategory;
  allow_study_group: boolean;
  linked_project_type: ProjectType | null;
  is_demo: boolean;
}

interface RawStudyGroupRow {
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
  academic_terms: { name: string } | { name: string }[] | null;
  profiles: { display_name: string } | { display_name: string }[] | null;
  study_group_members: Array<{ user_id: string }> | null;
}

function pickRelationField<T>(
  rel: T | T[] | null | undefined,
): T | null {
  if (!rel) return null;
  if (Array.isArray(rel)) return rel[0] ?? null;
  return rel;
}

export async function listCourses(
  rawFilter: Partial<CourseFilterInput> = {},
  allItems = false,
): Promise<CourseListResult> {
  const parsed = courseFilterSchema.safeParse(rawFilter);
  const filter = parsed.success
    ? parsed.data
    : {
        query: "",
        credits: undefined,
        category: undefined,
        onlyRecruiting: false,
        page: 1,
        pageSize: courseFilterSchema.shape.pageSize.catch(24).parse(rawFilter.pageSize),
      };

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      items: [],
      total: 0,
      page: filter.page,
      pageSize: filter.pageSize,
      summary: computeCatalogCreditSummary([]),
    };
  }

  let queryBuilder = supabase
    .from("courses")
    .select(
      "id, code, name, credits, recommended_semester, curriculum_version, category, allow_study_group, linked_project_type, is_demo",
    )
    .eq("is_active", true)
    .order("recommended_semester", { ascending: true, nullsFirst: false })
    .order("code", { ascending: true });

  const normalizedQuery = normalizeVietnameseText(filter.query);
  if (normalizedQuery) {
    queryBuilder = queryBuilder.ilike("search_text", `%${normalizedQuery}%`);
  }
  if (filter.credits !== undefined) {
    queryBuilder = queryBuilder.eq("credits", filter.credits);
  }
  if (filter.category) {
    queryBuilder = queryBuilder.eq("category", filter.category);
  }

  const { data: coursesData, error: coursesError } = await queryBuilder;
  if (coursesError || !coursesData) {
    return {
      items: [],
      total: 0,
      page: filter.page,
      pageSize: filter.pageSize,
      summary: computeCatalogCreditSummary([]),
    };
  }

  const rawCourses = coursesData as RawCourseDbRow[];
  const courseIds = rawCourses.map((c) => c.id);

  const countByCourseId = new Map<string, number>();
  if (courseIds.length > 0) {
    const { data: groupRows } = await supabase
      .from("study_groups")
      .select("course_id, operational_status")
      .in("course_id", courseIds)
      .eq("moderation_status", "approved")
      .in("operational_status", ["recruiting", "target_reached"]);

    for (const row of (groupRows ?? []) as Array<{
      course_id: string;
      operational_status: StudyGroupStatus;
    }>) {
      countByCourseId.set(
        row.course_id,
        (countByCourseId.get(row.course_id) ?? 0) + 1,
      );
    }
  }

  const mapped: CourseListItem[] = rawCourses.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    credits: row.credits,
    recommendedSemester: row.recommended_semester,
    curriculumVersion: row.curriculum_version,
    category: row.category,
    allowStudyGroup: row.allow_study_group,
    linkedProjectType: row.linked_project_type,
    isDemo: row.is_demo,
    activeStudyGroupCount: countByCourseId.get(row.id) ?? 0,
  }));

  const filtered = filter.onlyRecruiting
    ? mapped.filter((c) => c.activeStudyGroupCount > 0)
    : mapped;

  return {
    ...paginateItems(filtered, filter.page, allItems ? Math.max(1, filtered.length) : filter.pageSize),
    summary: computeCatalogCreditSummary(filtered),
  };
}

export async function getCourseById(
  id: string,
  currentUserId?: string,
): Promise<CourseDetailResult | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return null;
  }

  const { data: courseData, error: courseError } = await supabase
    .from("courses")
    .select(
      "id, code, name, credits, recommended_semester, curriculum_version, category, allow_study_group, linked_project_type, is_demo",
    )
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (courseError || !courseData) {
    return null;
  }

  const courseRow = courseData as RawCourseDbRow;

  const { data: groupsData } = await supabase
    .from("study_groups")
    .select(
      currentUserId
        ? "id, course_id, term_id, creator_id, title, demand_reason, description, target_size, max_size, moderation_status, operational_status, rejection_reason, created_at, academic_terms(name), profiles!study_groups_creator_id_fkey(display_name), study_group_members(user_id)"
        : "id, course_id, term_id, creator_id, title, demand_reason, description, target_size, max_size, moderation_status, operational_status, rejection_reason, created_at, academic_terms(name), study_group_members(user_id)",
    )
    .eq("course_id", courseRow.id)
    .eq("moderation_status", "approved")
    .order("created_at", { ascending: false });

  const studyGroups: StudyGroupListItem[] = ((groupsData ?? []) as unknown as RawStudyGroupRow[]).map(
    (g) => {
      const members = g.study_group_members ?? [];
      const term = pickRelationField(g.academic_terms);
      const creator = pickRelationField(g.profiles);
      return {
        id: g.id,
        courseId: g.course_id,
        courseCode: courseRow.code,
        courseName: courseRow.name,
        courseCredits: courseRow.credits,
        termId: g.term_id,
        termName: term?.name ?? "",
        creatorId: g.creator_id,
        creatorName: creator?.display_name ?? "Sinh viên",
        title: g.title,
        demandReason: g.demand_reason,
        description: g.description,
        targetSize: g.target_size,
        maxSize: g.max_size,
        memberCount: members.length,
        moderationStatus: g.moderation_status,
        operationalStatus: g.operational_status,
        rejectionReason: g.rejection_reason,
        isJoined: currentUserId ? members.some((m) => m.user_id === currentUserId) : false,
        createdAt: g.created_at,
      };
    },
  );

  const activeCount = studyGroups.filter(
    (g) => g.operationalStatus === "recruiting" || g.operationalStatus === "target_reached",
  ).length;

  return {
    course: {
      id: courseRow.id,
      code: courseRow.code,
      name: courseRow.name,
      credits: courseRow.credits,
      recommendedSemester: courseRow.recommended_semester,
      curriculumVersion: courseRow.curriculum_version,
      category: courseRow.category,
      allowStudyGroup: courseRow.allow_study_group,
      linkedProjectType: courseRow.linked_project_type,
      isDemo: courseRow.is_demo,
      activeStudyGroupCount: activeCount,
    },
    studyGroups,
  };
}
