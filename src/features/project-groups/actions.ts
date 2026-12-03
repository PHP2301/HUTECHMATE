"use server";

import { revalidatePath } from "next/cache";
import { requireActiveActionAuth } from "@/lib/auth/guards";
import { enforceServerRateLimit } from "@/lib/security/rate-limit";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errResult, okResult, type ActionResult } from "@/types/actions";
import type { ModerationStatus, ProjectGroupStatus } from "@/types/database";
import {
  createProjectGroupSchema,
  evaluateJoinRequestEligibility,
  joinRequestIdSchema,
  normalizeProjectSkillRequirements,
  projectGroupIdSchema,
  projectGroupMemberActionSchema,
  reviewJoinRequestSchema,
  submitJoinRequestSchema,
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

function mapProjectRpcError(message: string): ActionResult<never> {
  if (message.includes("UNAUTHENTICATED")) {
    return errResult("UNAUTHENTICATED", "Vui lòng đăng nhập để thực hiện thao tác này.");
  }
  if (message.includes("RATE_LIMITED")) {
    return errResult(
      "RATE_LIMITED",
      "Bạn đã thực hiện thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
    );
  }
  if (message.includes("FORBIDDEN")) {
    return errResult("FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.");
  }
  if (message.includes("JOIN_REQUEST_NOT_FOUND") || message.includes("GROUP_NOT_FOUND")) {
    return errResult("NOT_FOUND", "Không tìm thấy nhóm đồ án hoặc yêu cầu tham gia.");
  }
  if (message.includes("REQUEST_NOT_PENDING")) {
    return errResult("CONFLICT", "Yêu cầu tham gia này đã được xử lý trước đó.");
  }
  if (message.includes("GROUP_NOT_RECRUITING") || message.includes("GROUP_FULL")) {
    return errResult("CONFLICT", "Nhóm đồ án đã đủ thành viên hoặc đã ngừng tuyển.");
  }
  if (message.includes("LEADER_CANNOT_LEAVE_WITHOUT_TRANSFER")) {
    return errResult(
      "CONFLICT",
      "Trưởng nhóm cần chuyển quyền trưởng nhóm cho thành viên khác trước khi rời nhóm.",
    );
  }
  if (message.includes("TARGET_NOT_ACTIVE_MEMBER")) {
    return errResult("CONFLICT", "Người được chọn hiện không phải thành viên đang hoạt động.");
  }
  if (message.includes("SAME_LEADER")) {
    return errResult("VALIDATION_ERROR", "Bạn đang là trưởng nhóm hiện tại.");
  }
  return errResult("INTERNAL_ERROR", "Không thể xử lý thao tác nhóm đồ án.");
}

export async function createProjectGroupAction(
  rawInput: unknown,
): Promise<ActionResult<{ groupId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = createProjectGroupSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin tạo nhóm đồ án chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const v = parsed.data;
  const { data: majorRow, error: majorErr } = await supabase
    .from("majors")
    .select("id, university_id")
    .eq("id", v.majorId)
    .maybeSingle();

  if (majorErr || !majorRow) {
    return errResult("VALIDATION_ERROR", "Ngành học không tồn tại.", {
      majorId: ["Vui lòng chọn ngành học hợp lệ."],
    });
  }

  const universityId = (majorRow as { id: string; university_id: string }).university_id;
  const normalizedSkills = normalizeProjectSkillRequirements(
    v.requiredSkillIds,
    v.preferredSkillIds,
  );
  const sanitizedRoles = v.recruitingRoles
    .map((role) => sanitizePlainText(role, 60))
    .filter((role) => role.length > 0);

  const { data: groupIdData, error: rpcError } = await supabase.rpc(
    "create_project_group_with_leader",
    {
      p_university_id: universityId,
      p_major_id: v.majorId,
      p_term_id: v.termId,
      p_course_id: v.courseId,
      p_title: sanitizePlainText(v.title, 140),
      p_project_type: v.projectType,
      p_summary: sanitizePlainText(v.summary, 1200),
      p_recruiting_roles: sanitizedRoles,
      p_max_members: v.maxMembers,
      p_recruitment_deadline: v.recruitmentDeadline,
      p_required_skill_ids: normalizedSkills.requiredSkillIds,
      p_preferred_skill_ids: normalizedSkills.preferredSkillIds,
    },
  );

  if (rpcError || !groupIdData) {
    return mapProjectRpcError(rpcError?.message ?? "");
  }

  const groupId = String(groupIdData);

  revalidatePath("/projects");
  revalidatePath("/my-groups");
  revalidatePath("/admin/approvals");

  return okResult({ groupId });
}

export async function submitJoinRequestAction(
  rawInput: unknown,
): Promise<ActionResult<{ requestId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = submitJoinRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin yêu cầu tham gia chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const allowed = await enforceServerRateLimit("submit_join_request", 3600, 20);
  if (!allowed) {
    return errResult(
      "RATE_LIMITED",
      "Bạn đã gửi quá nhiều yêu cầu tham gia. Vui lòng thử lại sau.",
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const v = parsed.data;
  const { data: groupData, error: groupErr } = await supabase
    .from("project_groups")
    .select(
      "id, title, leader_id, moderation_status, operational_status, max_members, project_group_members(user_id, left_at, removed_at)",
    )
    .eq("id", v.projectGroupId)
    .maybeSingle();

  if (groupErr) {
    return errResult("INTERNAL_ERROR", "Không thể kiểm tra thông tin nhóm đồ án.");
  }
  if (!groupData) {
    return errResult("NOT_FOUND", "Không tìm thấy nhóm đồ án.");
  }

  const group = groupData as {
    id: string;
    title: string;
    leader_id: string;
    moderation_status: ModerationStatus;
    operational_status: ProjectGroupStatus;
    max_members: number;
    project_group_members: Array<{
      user_id: string;
      left_at: string | null;
      removed_at: string | null;
    }> | null;
  };

  const activeMembers = (group.project_group_members ?? []).filter(
    (m) => m.left_at === null && m.removed_at === null,
  );
  const isActiveMember = activeMembers.some((m) => m.user_id === auth.data.userId);

  const { data: existingPending } = await supabase
    .from("join_requests")
    .select("id")
    .eq("project_group_id", v.projectGroupId)
    .eq("applicant_id", auth.data.userId)
    .eq("status", "pending")
    .maybeSingle();

  const eligibility = evaluateJoinRequestEligibility({
    applicantId: auth.data.userId,
    leaderId: group.leader_id,
    moderationStatus: group.moderation_status,
    operationalStatus: group.operational_status,
    currentMemberCount: Math.max(activeMembers.length, 1),
    maxMembers: group.max_members,
    isActiveMember,
    hasPendingRequest: Boolean(existingPending),
  });

  if (!eligibility.allowed) {
    return errResult(eligibility.code, eligibility.message);
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("join_requests")
    .insert({
      project_group_id: v.projectGroupId,
      applicant_id: auth.data.userId,
      desired_role: sanitizePlainText(v.desiredRole, 80),
      message: sanitizePlainText(v.message, 600),
      status: "pending",
    })
    .select("id")
    .single();

  if (insertErr || !inserted) {
    return errResult("CONFLICT", "Không thể gửi yêu cầu tham gia nhóm lúc này.");
  }

  // Notify group leader if service role is available (notifications table has no client INSERT policy)
  const adminClient = createSupabaseAdminClient();
  if (adminClient) {
    await adminClient.from("notifications").insert({
      recipient_id: group.leader_id,
      type: "join_request_received",
      title: "Có yêu cầu tham gia nhóm mới",
      body: `${auth.data.displayName} muốn ứng tuyển vào nhóm "${group.title}".`,
      link_path: `/projects/${group.id}`,
    });
  }

  revalidatePath(`/projects/${v.projectGroupId}`);
  revalidatePath("/my-groups");

  return okResult({ requestId: (inserted as { id: string }).id });
}

export async function acceptJoinRequestAction(rawInput: unknown): Promise<
  ActionResult<{
    memberCount: number;
    operationalStatus: ProjectGroupStatus;
  }>
> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalized =
    typeof rawInput === "string" ? { requestId: rawInput } : rawInput;
  const parsed = joinRequestIdSchema.safeParse(normalized);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Mã yêu cầu tham gia không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data, error } = await supabase.rpc("accept_join_request", {
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    return mapProjectRpcError(error.message);
  }

  const rows = (data ?? []) as Array<{
    member_count: number;
    operational_status: ProjectGroupStatus;
  }>;
  const first = rows[0];

  revalidatePath("/projects");
  revalidatePath("/my-groups");
  revalidatePath("/messages");

  return okResult({
    memberCount: first?.member_count ?? 1,
    operationalStatus: first?.operational_status ?? "recruiting",
  });
}

export async function rejectJoinRequestAction(
  rawInput: unknown,
): Promise<ActionResult<{ requestId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalized =
    typeof rawInput === "string" ? { requestId: rawInput } : rawInput;
  const parsed = reviewJoinRequestSchema.safeParse(normalized);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin từ chối yêu cầu không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const cleanNote = parsed.data.note
    ? sanitizePlainText(parsed.data.note, 300)
    : null;

  const { error } = await supabase.rpc("reject_join_request", {
    p_request_id: parsed.data.requestId,
    p_note: cleanNote,
  });

  if (error) {
    return mapProjectRpcError(error.message);
  }

  revalidatePath("/projects");
  revalidatePath("/my-groups");

  return okResult({ requestId: parsed.data.requestId });
}

export async function withdrawJoinRequestAction(
  rawInput: unknown,
): Promise<ActionResult<{ requestId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalized =
    typeof rawInput === "string" ? { requestId: rawInput } : rawInput;
  const parsed = joinRequestIdSchema.safeParse(normalized);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Mã yêu cầu tham gia không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data, error } = await supabase
    .from("join_requests")
    .update({ status: "withdrawn" })
    .eq("id", parsed.data.requestId)
    .eq("applicant_id", auth.data.userId)
    .eq("status", "pending")
    .select("id, project_group_id")
    .maybeSingle();

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể rút yêu cầu tham gia.");
  }
  if (!data) {
    return errResult(
      "NOT_FOUND",
      "Không tìm thấy yêu cầu đang chờ duyệt để rút lại.",
    );
  }

  const groupId = (data as { id: string; project_group_id: string }).project_group_id;
  revalidatePath(`/projects/${groupId}`);
  revalidatePath("/my-groups");

  return okResult({ requestId: parsed.data.requestId });
}

export async function removeProjectMemberAction(
  rawInput: unknown,
): Promise<ActionResult<{ groupId: string; userId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = projectGroupMemberActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin thành viên không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { error } = await supabase.rpc("remove_project_member", {
    p_project_group_id: parsed.data.groupId,
    p_target_user_id: parsed.data.userId,
  });

  if (error) {
    return mapProjectRpcError(error.message);
  }

  revalidatePath(`/projects/${parsed.data.groupId}`);
  revalidatePath("/my-groups");
  revalidatePath("/messages");

  return okResult({ groupId: parsed.data.groupId, userId: parsed.data.userId });
}

export async function leaveProjectGroupAction(
  rawInput: unknown,
): Promise<ActionResult<{ groupId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalized =
    typeof rawInput === "string" ? { groupId: rawInput } : rawInput;
  const parsed = projectGroupIdSchema.safeParse(normalized);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Mã nhóm đồ án không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { error } = await supabase.rpc("remove_project_member", {
    p_project_group_id: parsed.data.groupId,
    p_target_user_id: auth.data.userId,
  });

  if (error) {
    return mapProjectRpcError(error.message);
  }

  revalidatePath(`/projects/${parsed.data.groupId}`);
  revalidatePath("/my-groups");
  revalidatePath("/messages");

  return okResult({ groupId: parsed.data.groupId });
}

export async function transferLeadershipAction(
  rawInput: unknown,
): Promise<ActionResult<{ groupId: string; newLeaderId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = projectGroupMemberActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin chuyển quyền trưởng nhóm không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { error } = await supabase.rpc("transfer_project_leadership", {
    p_project_group_id: parsed.data.groupId,
    p_new_leader_id: parsed.data.userId,
  });

  if (error) {
    return mapProjectRpcError(error.message);
  }

  revalidatePath(`/projects/${parsed.data.groupId}`);
  revalidatePath("/my-groups");

  return okResult({
    groupId: parsed.data.groupId,
    newLeaderId: parsed.data.userId,
  });
}

export async function closeProjectGroupAction(
  rawInput: unknown,
): Promise<ActionResult<{ groupId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalized =
    typeof rawInput === "string" ? { groupId: rawInput } : rawInput;
  const parsed = projectGroupIdSchema.safeParse(normalized);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Mã nhóm đồ án không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("project_groups")
    .select("id, leader_id")
    .eq("id", parsed.data.groupId)
    .maybeSingle();

  if (fetchErr) {
    return errResult("INTERNAL_ERROR", "Không thể kiểm tra nhóm đồ án.");
  }
  if (!existing) {
    return errResult("NOT_FOUND", "Không tìm thấy nhóm đồ án.");
  }
  if ((existing as { leader_id: string }).leader_id !== auth.data.userId) {
    return errResult("FORBIDDEN", "Chỉ trưởng nhóm mới có quyền đóng tuyển.");
  }

  const { error: updateErr } = await supabase
    .from("project_groups")
    .update({ operational_status: "closed" })
    .eq("id", parsed.data.groupId);

  if (updateErr) {
    return errResult("INTERNAL_ERROR", "Không thể đóng tuyển nhóm đồ án.");
  }

  revalidatePath("/projects");
  revalidatePath(`/projects/${parsed.data.groupId}`);
  revalidatePath("/my-groups");

  return okResult({ groupId: parsed.data.groupId });
}
