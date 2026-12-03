import type {
  AppRole,
  CourseCategory,
  JoinRequestStatus,
  ModerationStatus,
  NotificationType,
  ProjectGroupStatus,
  ProjectType,
  RecruitmentPostType,
  SkillCategory,
  SkillRequirementLevel,
  StudyDemandReason,
  StudyGroupStatus,
} from "./database";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  role: AppRole;
  displayName: string;
  onboardingCompleted: boolean;
  accountStatus: "active" | "suspended" | "deletion_requested";
}

export interface CourseListItem {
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
  activeStudyGroupCount: number;
}

export interface StudyGroupListItem {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  courseCredits: number;
  termId: string;
  termName: string;
  creatorId: string;
  creatorName: string;
  title: string;
  demandReason: StudyDemandReason;
  description: string | null;
  targetSize: number;
  maxSize: number;
  memberCount: number;
  moderationStatus: ModerationStatus;
  operationalStatus: StudyGroupStatus;
  rejectionReason: string | null;
  isJoined: boolean;
  createdAt: string;
}

export interface ProjectGroupSkillTag {
  skillId: string;
  name: string;
  category: SkillCategory;
  requirementLevel: SkillRequirementLevel;
}

export interface ProjectGroupListItem {
  id: string;
  title: string;
  projectType: ProjectType;
  majorId: string;
  majorName: string;
  termId: string;
  termName: string;
  leaderId: string;
  leaderName: string;
  summary: string;
  recruitingRoles: string[];
  maxMembers: number;
  currentMemberCount: number;
  recruitmentDeadline: string | null;
  moderationStatus: ModerationStatus;
  operationalStatus: ProjectGroupStatus;
  rejectionReason: string | null;
  skills: ProjectGroupSkillTag[];
  matchScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  updatedAt: string;
}

export interface JoinRequestItem {
  id: string;
  projectGroupId: string;
  projectGroupTitle: string;
  applicantId: string;
  applicantName: string;
  applicantMajor: string | null;
  applicantSkills: string[];
  desiredRole: string;
  message: string;
  status: JoinRequestStatus;
  createdAt: string;
}

export interface RecruitmentPostItem {
  id: string;
  authorId: string;
  authorName: string;
  postType: RecruitmentPostType;
  projectGroupId: string | null;
  projectGroupTitle: string | null;
  majorId: string | null;
  majorName: string | null;
  projectType: ProjectType;
  title: string;
  content: string;
  desiredRoles: string[];
  moderationStatus: ModerationStatus;
  isOpen: boolean;
  rejectionReason: string | null;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  clientMessageId: string;
  body: string;
  createdAt: string;
  deliveryState?: "sending" | "sent" | "failed";
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  linkPath: string | null;
  isRead: boolean;
  createdAt: string;
}
