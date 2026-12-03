"use server";

import { revalidatePath } from "next/cache";
import { requireActiveActionAuth } from "@/lib/auth/guards";
import { enforceServerRateLimit } from "@/lib/security/rate-limit";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errResult, okResult, type ActionResult } from "@/types/actions";
import type { ProjectType, StudyGroupStatus } from "@/types/database";
import {
  createStudyGroupSchema,
  evaluateStudyGroupCourseEligibility,
  joinStudyGroupSchema,
  studyGroupIdSchema,
} from "./schemas";

function zodFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_form";
    map[key] = [...(map[key] ?? []), issue.message];
  }
  return map;
}

function mapStudyGroupRpcError(message: string): ActionResult<never> {
  if (message.includes("UNAUTHENTICATED")) {
    return errResult("UNAUTHENTICATED", "Vui lòng đăng nhập để thực hiện thao tác này.");
  }
  if (message.includes("STUDY_GROUP_NOT_FOUND")) {
    return errResult("NOT_FOUND", "Không tìm thấy nhóm học vượt.");
  }
  if (message.includes("STUDY_GROUP_NOT_APPROVED")) {
    return errResult("CONFLICT", "Nhóm học vượt đang chờ kiểm duyệt hoặc chưa được hiển thị.");
  }
  if (message.includes("STUDY_GROUP_CLOSED")) {
    return errResult("CONFLICT", "Nhóm học vượt này đã đóng hoặc đã hủy.");
  }
  if (message.includes("ALREADY_JOINED")) {
    return errResult("CONFLICT", "Bạn đã tham gia nhóm học vượt này rồi.");
  }
  if (message.includes("STUDY_GROUP_FULL")) {
    return errResult("CONFLICT", "Nhóm học vượt đã đạt sĩ số tối đa.");
  }
  if (message.includes("NOT_A_MEMBER")) {
    return errResult("CONFLICT", "Bạn hiện không phải thành viên của nhóm này.");
  }
  return errResult("INTERNAL_ERROR", "Không thể xử lý yêu cầu nhóm học vượt.");
}

export async function createStudyGroupAction(rawInput: unknown): Promise<
  ActionResult<{
    groupId: string;
    redirectTo?: string;
  }>
> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = createStudyGroupSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin nhóm học vượt chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const allowed = await enforceServerRateLimit("create_study_group", 3600, 5);
  if (!allowed) {
    return errResult(
      "RATE_LIMITED",
      "Bạn đã tạo quá nhiều nhóm học vượt trong thời gian ngắn. Vui lòng thử lại sau.",
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const v = parsed.data;
  const { data: courseRow, error: courseErr } = await supabase
    .from("courses")
    .select("id, code, name, is_active, allow_study_group, linked_project_type")
    .eq("id", v.courseId)
    .maybeSingle();

  if (courseErr) {
    return errResult("INTERNAL_ERROR", "Không thể kiểm tra học phần từ cơ sở dữ liệu.");
  }

  const typedCourse = courseRow as {
    id: string;
    code: string;
    name: string;
    is_active: boolean;
    allow_study_group: boolean;
    linked_project_type: ProjectType | null;
  } | null;

  const eligibility = evaluateStudyGroupCourseEligibility(
    typedCourse
      ? {
          code: typedCourse.code,
          name: typedCourse.name,
          isActive: typedCourse.is_active,
          allowStudyGroup: typedCourse.allow_study_group,
          linkedProjectType: typedCourse.linked_project_type,
        }
      : null,
  );

  if (!eligibility.eligible) {
    if (eligibility.redirectTo) {
      return errResult("CONFLICT", eligibility.message, {
        courseId: [eligibility.message],
        redirectTo: [eligibility.redirectTo],
      });
    }
    return errResult(eligibility.code, eligibility.message, {
      courseId: [eligibility.message],
    });
  }

  const { data: insertedGroup, error: insertError } = await supabase
    .from("study_groups")
    .insert({
      course_id: v.courseId,
      term_id: v.termId,
      creator_id: auth.data.userId,
      title: sanitizePlainText(v.title, 140),
      demand_reason: v.demandReason,
      description: v.description ? sanitizePlainText(v.description, 1000) : null,
      target_size: v.targetSize,
      max_size: v.maxSize,
      moderation_status: "pending",
      operational_status: "recruiting",
    })
    .select("id")
    .single();

  if (insertError || !insertedGroup) {
    return errResult("INTERNAL_ERROR", "Không thể tạo nhóm học vượt. Vui lòng kiểm tra học kỳ.");
  }

  const groupId = (insertedGroup as { id: string }).id;

  // study_group_members has no direct authenticated INSERT RLS policy;
  // server-side admin client adds creator atomically after verified creation.
  const adminClient = createSupabaseAdminClient();
  const memberClient = adminClient ?? supabase;
  const { error: memberError } = await memberClient.from("study_group_members").insert({
    study_group_id: groupId,
    user_id: auth.data.userId,
    demand_reason: v.demandReason,
  });

  if (memberError) {
    return errResult(
      "INTERNAL_ERROR",
      "Đã tạo nhóm học vượt nhưng chưa thể ghi nhận thành viên khởi tạo.",
    );
  }

  revalidatePath("/study-groups");
  revalidatePath("/courses");
  revalidatePath(`/courses/${v.courseId}`);
  revalidatePath("/my-groups");
  revalidatePath("/admin/approvals");

  return okResult({ groupId });
}

export async function joinStudyGroupAction(rawInput: unknown): Promise<
  ActionResult<{
    memberCount: number;
    operationalStatus: StudyGroupStatus;
  }>
> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalizedInput =
    typeof rawInput === "string" ? { groupId: rawInput } : rawInput;
  const parsed = joinStudyGroupSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin tham gia nhóm không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data, error } = await supabase.rpc("join_study_group", {
    p_study_group_id: parsed.data.groupId,
    p_demand_reason: parsed.data.demandReason,
  });

  if (error) {
    return mapStudyGroupRpcError(error.message);
  }

  const rows = (data ?? []) as Array<{
    member_count: number;
    operational_status: StudyGroupStatus;
  }>;
  const first = rows[0];

  revalidatePath("/study-groups");
  revalidatePath(`/study-groups/${parsed.data.groupId}`);
  revalidatePath("/my-groups");

  return okResult({
    memberCount: first?.member_count ?? 1,
    operationalStatus: first?.operational_status ?? "recruiting",
  });
}

export async function leaveStudyGroupAction(rawInput: unknown): Promise<
  ActionResult<{
    memberCount: number;
    operationalStatus: StudyGroupStatus;
  }>
> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalizedInput =
    typeof rawInput === "string" ? { groupId: rawInput } : rawInput;
  const parsed = studyGroupIdSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Mã nhóm học vượt không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data, error } = await supabase.rpc("leave_study_group", {
    p_study_group_id: parsed.data.groupId,
  });

  if (error) {
    return mapStudyGroupRpcError(error.message);
  }

  const rows = (data ?? []) as Array<{
    member_count: number;
    operational_status: StudyGroupStatus;
  }>;
  const first = rows[0];

  revalidatePath("/study-groups");
  revalidatePath(`/study-groups/${parsed.data.groupId}`);
  revalidatePath("/my-groups");
  revalidatePath("/messages");

  return okResult({
    memberCount: first?.member_count ?? 0,
    operationalStatus: first?.operational_status ?? "recruiting",
  });
}

export async function closeStudyGroupAction(
  rawInput: unknown,
): Promise<ActionResult<{ groupId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalizedInput =
    typeof rawInput === "string" ? { groupId: rawInput } : rawInput;
  const parsed = studyGroupIdSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Mã nhóm học vượt không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("study_groups")
    .select("id, creator_id, operational_status")
    .eq("id", parsed.data.groupId)
    .maybeSingle();

  if (fetchErr) {
    return errResult("INTERNAL_ERROR", "Không thể kiểm tra nhóm học vượt.");
  }
  if (!existing) {
    return errResult("NOT_FOUND", "Không tìm thấy nhóm học vượt.");
  }

  const typed = existing as {
    id: string;
    creator_id: string;
    operational_status: StudyGroupStatus;
  };
  if (typed.creator_id !== auth.data.userId) {
    return errResult("FORBIDDEN", "Chỉ người tạo nhóm mới có quyền đóng nhóm học vượt.");
  }

  const { error: updateErr } = await supabase
    .from("study_groups")
    .update({ operational_status: "closed" })
    .eq("id", parsed.data.groupId);

  if (updateErr) {
    return errResult("INTERNAL_ERROR", "Không thể đóng nhóm học vượt.");
  }

  revalidatePath("/study-groups");
  revalidatePath(`/study-groups/${parsed.data.groupId}`);
  revalidatePath("/my-groups");

  return okResult({ groupId: parsed.data.groupId });
}
