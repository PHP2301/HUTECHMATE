import {
  computeCatalogCreditSummary,
  type CatalogCreditSummary,
} from "@/features/courses/parser";
import { requireAdminActionAuth } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AccountStatus,
  AppRole,
  CourseCategory,
  ModerationStatus,
  ProjectType,
  RecruitmentPostType,
  ReportStatus,
  ReportTargetType,
  SkillRow,
  StudyDemandReason,
} from "@/types/database";

export interface PendingStudyGroupApproval {
  id: string;
  title: string;
  courseCode: string;
  courseName: string;
  creatorId: string;
  creatorName: string;
  demandReason: StudyDemandReason;
  targetSize: number;
  maxSize: number;
  description: string | null;
  moderationStatus: ModerationStatus;
  createdAt: string;
}

export interface PendingProjectGroupApproval {
  id: string;
  title: string;
  projectType: ProjectType;
  majorName: string;
  leaderId: string;
  leaderName: string;
  summary: string;
  maxMembers: number;
  moderationStatus: ModerationStatus;
  createdAt: string;
}

export interface PendingRecruitmentApproval {
  id: string;
  title: string;
  postType: RecruitmentPostType;
  projectType: ProjectType;
  authorId: string;
  authorName: string;
  content: string;
  moderationStatus: ModerationStatus;
  createdAt: string;
}

export interface PendingApprovalsBundle {
  studyGroups: PendingStudyGroupApproval[];
  projectGroups: PendingProjectGroupApproval[];
  recruitmentPosts: PendingRecruitmentApproval[];
}

export interface ModerationLogItem {
  id: string;
  actorId: string;
  actorName: string;
  targetType: string;
  targetId: string;
  action: string;
  reason: string | null;
  createdAt: string;
}

export interface AdminUserItem {
  id: string;
  displayName: string;
  email: string | null;
  role: AppRole;
  accountStatus: AccountStatus;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface AdminReportItem {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  details: string | null;
  evidenceSnapshot: Record<string, unknown>;
  status: ReportStatus;
  resolutionNote: string | null;
  handledAt: string | null;
  createdAt: string;
}

export async function listPendingApprovals(): Promise<PendingApprovalsBundle> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { studyGroups: [], projectGroups: [], recruitmentPosts: [] };
  }

  const [sgRes, pgRes, rpRes] = await Promise.all([
    supabase
      .from("study_groups")
      .select(
        "id, title, course_id, creator_id, demand_reason, target_size, max_size, description, moderation_status, created_at",
      )
      .eq("moderation_status", "pending")
      .order("created_at", { ascending: true }),
    supabase
      .from("project_groups")
      .select(
        "id, title, project_type, major_id, leader_id, summary, max_members, moderation_status, created_at",
      )
      .eq("moderation_status", "pending")
      .order("created_at", { ascending: true }),
    supabase
      .from("recruitment_posts")
      .select(
        "id, title, post_type, project_type, author_id, content, moderation_status, created_at",
      )
      .eq("moderation_status", "pending")
      .order("created_at", { ascending: true }),
  ]);

  const sgRows = (sgRes.data ?? []) as Array<{
    id: string;
    title: string;
    course_id: string;
    creator_id: string;
    demand_reason: StudyDemandReason;
    target_size: number;
    max_size: number;
    description: string | null;
    moderation_status: ModerationStatus;
    created_at: string;
  }>;

  const pgRows = (pgRes.data ?? []) as Array<{
    id: string;
    title: string;
    project_type: ProjectType;
    major_id: string;
    leader_id: string;
    summary: string;
    max_members: number;
    moderation_status: ModerationStatus;
    created_at: string;
  }>;

  const rpRows = (rpRes.data ?? []) as Array<{
    id: string;
    title: string;
    post_type: RecruitmentPostType;
    project_type: ProjectType;
    author_id: string;
    content: string;
    moderation_status: ModerationStatus;
    created_at: string;
  }>;

  const userIds = Array.from(
    new Set([
      ...sgRows.map((r) => r.creator_id),
      ...pgRows.map((r) => r.leader_id),
      ...rpRows.map((r) => r.author_id),
    ]),
  );
  const courseIds = Array.from(new Set(sgRows.map((r) => r.course_id)));
  const majorIds = Array.from(new Set(pgRows.map((r) => r.major_id)));

  const [profilesRes, coursesRes, majorsRes] = await Promise.all([
    userIds.length > 0
      ? supabase.from("profiles").select("id, display_name").in("id", userIds)
      : Promise.resolve({ data: [] }),
    courseIds.length > 0
      ? supabase.from("courses").select("id, code, name").in("id", courseIds)
      : Promise.resolve({ data: [] }),
    majorIds.length > 0
      ? supabase.from("majors").select("id, name").in("id", majorIds)
      : Promise.resolve({ data: [] }),
  ]);

  const profileMap = new Map<string, string>(
    ((profilesRes.data ?? []) as Array<{ id: string; display_name: string }>).map((p) => [
      p.id,
      p.display_name,
    ]),
  );
  const courseMap = new Map<string, { code: string; name: string }>(
    ((coursesRes.data ?? []) as Array<{ id: string; code: string; name: string }>).map((c) => [
      c.id,
      { code: c.code, name: c.name },
    ]),
  );
  const majorMap = new Map<string, string>(
    ((majorsRes.data ?? []) as Array<{ id: string; name: string }>).map((m) => [m.id, m.name]),
  );

  return {
    studyGroups: sgRows.map((row) => {
      const course = courseMap.get(row.course_id);
      return {
        id: row.id,
        title: row.title,
        courseCode: course?.code ?? "N/A",
        courseName: course?.name ?? "Học phần",
        creatorId: row.creator_id,
        creatorName: profileMap.get(row.creator_id) ?? "Sinh viên",
        demandReason: row.demand_reason,
        targetSize: row.target_size,
        maxSize: row.max_size,
        description: row.description,
        moderationStatus: row.moderation_status,
        createdAt: row.created_at,
      };
    }),
    projectGroups: pgRows.map((row) => ({
      id: row.id,
      title: row.title,
      projectType: row.project_type,
      majorName: majorMap.get(row.major_id) ?? "Ngành học",
      leaderId: row.leader_id,
      leaderName: profileMap.get(row.leader_id) ?? "Sinh viên",
      summary: row.summary,
      maxMembers: row.max_members,
      moderationStatus: row.moderation_status,
      createdAt: row.created_at,
    })),
    recruitmentPosts: rpRows.map((row) => ({
      id: row.id,
      title: row.title,
      postType: row.post_type,
      projectType: row.project_type,
      authorId: row.author_id,
      authorName: profileMap.get(row.author_id) ?? "Sinh viên",
      content: row.content,
      moderationStatus: row.moderation_status,
      createdAt: row.created_at,
    })),
  };
}

export async function listModerationLogs(limit = 50): Promise<ModerationLogItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 100);
  const { data } = await supabase
    .from("moderation_logs")
    .select("id, actor_id, target_type, target_id, action, reason, created_at")
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  const rows = (data ?? []) as Array<{
    id: string;
    actor_id: string;
    target_type: string;
    target_id: string;
    action: string;
    reason: string | null;
    created_at: string;
  }>;

  if (rows.length === 0) {
    return [];
  }

  const actorIds = Array.from(new Set(rows.map((r) => r.actor_id)));
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", actorIds);

  const nameMap = new Map<string, string>(
    ((profiles ?? []) as Array<{ id: string; display_name: string }>).map((p) => [
      p.id,
      p.display_name,
    ]),
  );

  return rows.map((row) => ({
    id: row.id,
    actorId: row.actor_id,
    actorName: nameMap.get(row.actor_id) ?? "Quản trị viên",
    targetType: row.target_type,
    targetId: row.target_id,
    action: row.action,
    reason: row.reason,
    createdAt: row.created_at,
  }));
}

export async function listAdminUsers(options?: {
  query?: string;
  status?: AccountStatus;
  limit?: number;
}): Promise<AdminUserItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const safeLimit = Math.min(Math.max(1, Math.trunc(options?.limit ?? 50)), 100);
  let profilesQuery = supabase
    .from("profiles")
    .select("id, display_name, account_status, onboarding_completed, created_at")
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (options?.status) {
    profilesQuery = profilesQuery.eq("account_status", options.status);
  }
  if (options?.query?.trim()) {
    profilesQuery = profilesQuery.ilike("display_name", `%${options.query.trim()}%`);
  }

  const { data: profiles } = await profilesQuery;
  const profileRows = (profiles ?? []) as Array<{
    id: string;
    display_name: string;
    account_status: AccountStatus;
    onboarding_completed: boolean;
    created_at: string;
  }>;

  if (profileRows.length === 0) {
    return [];
  }

  const userIds = profileRows.map((p) => p.id);
  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("user_id, role")
    .in("user_id", userIds);

  const roleMap = new Map<string, AppRole>(
    ((roleRows ?? []) as Array<{ user_id: string; role: AppRole }>).map((r) => [
      r.user_id,
      r.role,
    ]),
  );

  const auth = await requireAdminActionAuth();
  if (!auth.ok) return [];
  const emailMap = new Map<string, string>();
  const adminClient = createSupabaseAdminClient();
  if (adminClient) {
    const { data: privateRows } = await adminClient
      .from("profile_private")
      .select("user_id, email")
      .in("user_id", userIds);
    for (const row of (privateRows ?? []) as Array<{ user_id: string; email: string }>) {
      emailMap.set(row.user_id, row.email);
    }
  }

  return profileRows.map((p) => ({
    id: p.id,
    displayName: p.display_name,
    email: emailMap.get(p.id) ?? null,
    role: roleMap.get(p.id) ?? "student",
    accountStatus: p.account_status,
    onboardingCompleted: p.onboarding_completed,
    createdAt: p.created_at,
  }));
}

export async function listAllSkills(): Promise<SkillRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const { data } = await supabase
    .from("skills")
    .select("id, slug, name, category, is_active")
    .order("category")
    .order("name");

  return (data ?? []) as SkillRow[];
}

export async function listAdminReports(status?: ReportStatus): Promise<AdminReportItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  let query = supabase
    .from("reports")
    .select(
      "id, reporter_id, target_type, target_id, reason, details, evidence_snapshot, status, resolution_note, handled_at, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(50);

  if (status) {
    query = query.eq("status", status);
  }

  const { data } = await query;
  const rows = (data ?? []) as Array<{
    id: string;
    reporter_id: string;
    target_type: ReportTargetType;
    target_id: string;
    reason: string;
    details: string | null;
    evidence_snapshot: Record<string, unknown>;
    status: ReportStatus;
    resolution_note: string | null;
    handled_at: string | null;
    created_at: string;
  }>;

  if (rows.length === 0) {
    return [];
  }

  const reporterIds = Array.from(new Set(rows.map((r) => r.reporter_id)));
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", reporterIds);

  const nameMap = new Map<string, string>(
    ((profiles ?? []) as Array<{ id: string; display_name: string }>).map((p) => [
      p.id,
      p.display_name,
    ]),
  );

  return rows.map((row) => ({
    id: row.id,
    reporterId: row.reporter_id,
    reporterName: nameMap.get(row.reporter_id) ?? "Sinh viên",
    targetType: row.target_type,
    targetId: row.target_id,
    reason: row.reason,
    details: row.details,
    evidenceSnapshot: row.evidence_snapshot ?? {},
    status: row.status,
    resolutionNote: row.resolution_note,
    handledAt: row.handled_at,
    createdAt: row.created_at,
  }));
}

export interface AdminOverviewStats {
  pendingStudyGroupsCount: number;
  pendingProjectGroupsCount: number;
  pendingRecruitmentPostsCount: number;
  pendingApprovalsCount: number;
  pendingReportsCount: number;
  activeCoursesCount: number;
  activeUsersCount: number;
  recentLogs: ModerationLogItem[];
}

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      pendingStudyGroupsCount: 0,
      pendingProjectGroupsCount: 0,
      pendingRecruitmentPostsCount: 0,
      pendingApprovalsCount: 0,
      pendingReportsCount: 0,
      activeCoursesCount: 0,
      activeUsersCount: 0,
      recentLogs: [],
    };
  }

  const [sgRes, pgRes, rpRes, reportsRes, coursesRes, usersRes, recentLogs] = await Promise.all([
    supabase
      .from("study_groups")
      .select("id", { count: "exact", head: true })
      .eq("moderation_status", "pending"),
    supabase
      .from("project_groups")
      .select("id", { count: "exact", head: true })
      .eq("moderation_status", "pending"),
    supabase
      .from("recruitment_posts")
      .select("id", { count: "exact", head: true })
      .eq("moderation_status", "pending"),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "reviewing"]),
    supabase
      .from("courses")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("account_status", "active"),
    listModerationLogs(10),
  ]);

  const pendingStudyGroupsCount = sgRes.count ?? 0;
  const pendingProjectGroupsCount = pgRes.count ?? 0;
  const pendingRecruitmentPostsCount = rpRes.count ?? 0;

  return {
    pendingStudyGroupsCount,
    pendingProjectGroupsCount,
    pendingRecruitmentPostsCount,
    pendingApprovalsCount:
      pendingStudyGroupsCount + pendingProjectGroupsCount + pendingRecruitmentPostsCount,
    pendingReportsCount: reportsRes.count ?? 0,
    activeCoursesCount: coursesRes.count ?? 0,
    activeUsersCount: usersRes.count ?? 0,
    recentLogs,
  };
}

export interface AdminUniversityItem {
  id: string;
  code: string;
  name: string;
}

export async function listAdminUniversities(): Promise<AdminUniversityItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const { data } = await supabase
    .from("universities")
    .select("id, code, name")
    .eq("is_active", true)
    .order("code", { ascending: true });

  return (data ?? []) as AdminUniversityItem[];
}

export interface AdminCourseItem {
  id: string;
  code: string;
  name: string;
  credits: number;
  recommendedSemester: number | null;
  curriculumVersion: string;
  category: CourseCategory;
  allowStudyGroup: boolean;
  linkedProjectType: ProjectType | null;
  isDemo: boolean;
}

export interface AdminCoursesResult {
  courses: AdminCourseItem[];
  summary: CatalogCreditSummary;
}

export async function listAdminCourses(): Promise<AdminCoursesResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      courses: [],
      summary: computeCatalogCreditSummary([]),
    };
  }

  const { data } = await supabase
    .from("courses")
    .select(
      "id, code, name, credits, recommended_semester, curriculum_version, category, allow_study_group, linked_project_type, is_demo",
    )
    .eq("is_active", true)
    .order("recommended_semester", { ascending: true, nullsFirst: false })
    .order("code", { ascending: true });

  const rows = (data ?? []) as Array<{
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
  }>;

  const courses: AdminCourseItem[] = rows.map((row) => ({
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
  }));

  return {
    courses,
    summary: computeCatalogCreditSummary(courses),
  };
}

export async function listRecentModerationEntities(): Promise<PendingApprovalsBundle> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { studyGroups: [], projectGroups: [], recruitmentPosts: [] };
  }

  const [sgRes, pgRes, rpRes] = await Promise.all([
    supabase
      .from("study_groups")
      .select(
        "id, title, course_id, creator_id, demand_reason, target_size, max_size, description, moderation_status, created_at",
      )
      .in("moderation_status", ["approved", "rejected", "hidden"])
      .order("updated_at", { ascending: false })
      .limit(20),
    supabase
      .from("project_groups")
      .select(
        "id, title, project_type, major_id, leader_id, summary, max_members, moderation_status, created_at",
      )
      .in("moderation_status", ["approved", "rejected", "hidden"])
      .order("updated_at", { ascending: false })
      .limit(20),
    supabase
      .from("recruitment_posts")
      .select(
        "id, title, post_type, project_type, author_id, content, moderation_status, created_at",
      )
      .in("moderation_status", ["approved", "rejected", "hidden"])
      .order("updated_at", { ascending: false })
      .limit(20),
  ]);

  const sgRows = (sgRes.data ?? []) as Array<{
    id: string;
    title: string;
    course_id: string;
    creator_id: string;
    demand_reason: StudyDemandReason;
    target_size: number;
    max_size: number;
    description: string | null;
    moderation_status: ModerationStatus;
    created_at: string;
  }>;

  const pgRows = (pgRes.data ?? []) as Array<{
    id: string;
    title: string;
    project_type: ProjectType;
    major_id: string;
    leader_id: string;
    summary: string;
    max_members: number;
    moderation_status: ModerationStatus;
    created_at: string;
  }>;

  const rpRows = (rpRes.data ?? []) as Array<{
    id: string;
    title: string;
    post_type: RecruitmentPostType;
    project_type: ProjectType;
    author_id: string;
    content: string;
    moderation_status: ModerationStatus;
    created_at: string;
  }>;

  const userIds = Array.from(
    new Set([
      ...sgRows.map((r) => r.creator_id),
      ...pgRows.map((r) => r.leader_id),
      ...rpRows.map((r) => r.author_id),
    ]),
  );
  const courseIds = Array.from(new Set(sgRows.map((r) => r.course_id)));
  const majorIds = Array.from(new Set(pgRows.map((r) => r.major_id)));

  const [profilesRes, coursesRes, majorsRes] = await Promise.all([
    userIds.length > 0
      ? supabase.from("profiles").select("id, display_name").in("id", userIds)
      : Promise.resolve({ data: [] }),
    courseIds.length > 0
      ? supabase.from("courses").select("id, code, name").in("id", courseIds)
      : Promise.resolve({ data: [] }),
    majorIds.length > 0
      ? supabase.from("majors").select("id, name").in("id", majorIds)
      : Promise.resolve({ data: [] }),
  ]);

  const profileMap = new Map<string, string>(
    ((profilesRes.data ?? []) as Array<{ id: string; display_name: string }>).map((p) => [
      p.id,
      p.display_name,
    ]),
  );
  const courseMap = new Map<string, { code: string; name: string }>(
    ((coursesRes.data ?? []) as Array<{ id: string; code: string; name: string }>).map((c) => [
      c.id,
      { code: c.code, name: c.name },
    ]),
  );
  const majorMap = new Map<string, string>(
    ((majorsRes.data ?? []) as Array<{ id: string; name: string }>).map((m) => [m.id, m.name]),
  );

  return {
    studyGroups: sgRows.map((row) => {
      const course = courseMap.get(row.course_id);
      return {
        id: row.id,
        title: row.title,
        courseCode: course?.code ?? "N/A",
        courseName: course?.name ?? "Học phần",
        creatorId: row.creator_id,
        creatorName: profileMap.get(row.creator_id) ?? "Sinh viên",
        demandReason: row.demand_reason,
        targetSize: row.target_size,
        maxSize: row.max_size,
        description: row.description,
        moderationStatus: row.moderation_status,
        createdAt: row.created_at,
      };
    }),
    projectGroups: pgRows.map((row) => ({
      id: row.id,
      title: row.title,
      projectType: row.project_type,
      majorName: majorMap.get(row.major_id) ?? "Ngành học",
      leaderId: row.leader_id,
      leaderName: profileMap.get(row.leader_id) ?? "Sinh viên",
      summary: row.summary,
      maxMembers: row.max_members,
      moderationStatus: row.moderation_status,
      createdAt: row.created_at,
    })),
    recruitmentPosts: rpRows.map((row) => ({
      id: row.id,
      title: row.title,
      postType: row.post_type,
      projectType: row.project_type,
      authorId: row.author_id,
      authorName: profileMap.get(row.author_id) ?? "Sinh viên",
      content: row.content,
      moderationStatus: row.moderation_status,
      createdAt: row.created_at,
    })),
  };
}

export interface AdminCourseListItem {
  id: string;
  code: string;
  name: string;
  credits: number;
  recommendedSemester: number | null;
  curriculumVersion: string;
  category: CourseCategory;
  allowStudyGroup: boolean;
  linkedProjectType: ProjectType | null;
  isDemo: boolean;
  isActive: boolean;
}

export interface AdminUniversityOption {
  id: string;
  code: string;
  name: string;
}

export async function listAdminCoursesAndUniversities(): Promise<{
  courses: AdminCourseListItem[];
  universities: AdminUniversityOption[];
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { courses: [], universities: [] };
  }

  const [coursesRes, uniRes] = await Promise.all([
    supabase
      .from("courses")
      .select(
        "id, code, name, credits, recommended_semester, curriculum_version, category, allow_study_group, linked_project_type, is_demo, is_active",
      )
      .order("recommended_semester", { ascending: true, nullsFirst: false })
      .order("code", { ascending: true }),
    supabase
      .from("universities")
      .select("id, code, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  const courses = (
    (coursesRes.data ?? []) as Array<{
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
      is_active: boolean;
    }>
  ).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    credits: c.credits,
    recommendedSemester: c.recommended_semester,
    curriculumVersion: c.curriculum_version,
    category: c.category,
    allowStudyGroup: c.allow_study_group,
    linkedProjectType: c.linked_project_type,
    isDemo: c.is_demo,
    isActive: c.is_active,
  }));

  const universities = (uniRes.data ?? []) as AdminUniversityOption[];
  return { courses, universities };
}
