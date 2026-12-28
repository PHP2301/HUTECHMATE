export type AppRole = "student" | "admin";
export type AccountStatus = "active" | "suspended" | "deletion_requested";
export type ModerationStatus = "pending" | "approved" | "rejected" | "hidden";
export type StudyGroupStatus = "recruiting" | "target_reached" | "closed" | "cancelled";
export type StudyDemandReason = "accelerate" | "retake" | "improve";
export type ProjectType = "specialized" | "graduation";
export type ProjectGroupStatus = "recruiting" | "full" | "closed" | "cancelled";
export type ProjectMemberRole = "leader" | "member";
export type SkillRequirementLevel = "required" | "preferred";
export type RecruitmentPostType = "seeking_group" | "recruiting_members";
export type JoinRequestStatus = "pending" | "accepted" | "rejected" | "withdrawn";
export type ContactRequestStatus = "pending" | "accepted" | "rejected" | "cancelled";
export type ConversationType = "direct" | "project_group" | "study_group";
export type NotificationType =
  | "group_approved"
  | "group_rejected"
  | "group_hidden"
  | "post_approved"
  | "post_rejected"
  | "join_request_received"
  | "join_request_accepted"
  | "join_request_rejected"
  | "study_target_reached"
  | "contact_request_received"
  | "contact_request_accepted"
  | "new_message"
  | "market_order"
  | "report_resolved";
export type ReportStatus = "pending" | "reviewing" | "resolved" | "dismissed";
export type ReportTargetType =
  | "study_group"
  | "project_group"
  | "recruitment_post"
  | "profile"
  | "message";
export type CourseCategory =
  | "general"
  | "core"
  | "elective"
  | "project"
  | "internship"
  | "physical_education"
  | "national_defense";

export type SkillCategory =
  | "Frontend"
  | "Backend"
  | "Mobile"
  | "Data"
  | "AI"
  | "Game"
  | "UI/UX"
  | "DevOps"
  | "Other";

export interface UniversityRow {
  id: string;
  code: string;
  name: string;
  short_name: string;
  allowed_email_domains: string[];
  is_active: boolean;
}

export interface FacultyRow {
  id: string;
  university_id: string;
  code: string;
  name: string;
  is_active: boolean;
}

export interface MajorRow {
  id: string;
  university_id: string;
  faculty_id: string;
  code: string;
  name: string;
  curriculum_version: string;
  is_active: boolean;
}

export interface AcademicTermRow {
  id: string;
  university_id: string;
  code: string;
  name: string;
  starts_on: string | null;
  ends_on: string | null;
  is_active: boolean;
}

export interface SkillRow {
  id: string;
  slug: string;
  name: string;
  category: SkillCategory;
  is_active: boolean;
}

export interface ProfileRow {
  id: string;
  display_name: string;
  university_id: string | null;
  faculty_id: string | null;
  major_id: string | null;
  academic_year: number | null;
  preferred_role: string | null;
  interested_project_type: ProjectType | null;
  bio: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  onboarding_completed: boolean;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface CourseRow {
  id: string;
  university_id: string;
  major_id: string | null;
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
  created_at: string;
  updated_at: string;
}
