"use server";

import { revalidatePath } from "next/cache";
import { requireActiveActionAuth } from "@/lib/auth/guards";
import { enforceServerRateLimit } from "@/lib/security/rate-limit";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errResult, okResult, type ActionResult } from "@/types/actions";
import {
  createRecruitmentPostSchema,
  recruitmentPostIdSchema,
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

export async function createRecruitmentPostAction(
  rawInput: unknown,
): Promise<ActionResult<{ postId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = createRecruitmentPostSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin bài đăng tìm đồng đội chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const allowed = await enforceServerRateLimit("create_recruitment_post", 3600, 10);
  if (!allowed) {
    return errResult(
      "RATE_LIMITED",
      "Bạn đã đăng quá nhiều bài trong thời gian ngắn. Vui lòng thử lại sau.",
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const v = parsed.data;
  if (v.postType === "recruiting_members" && v.projectGroupId) {
    const { data: groupData } = await supabase
      .from("project_groups")
      .select("id, leader_id")
      .eq("id", v.projectGroupId)
      .maybeSingle();

    if (!groupData) {
      return errResult("NOT_FOUND", "Không tìm thấy nhóm đồ án liên kết.");
    }
    if ((groupData as { leader_id: string }).leader_id !== auth.data.userId) {
      return errResult(
        "FORBIDDEN",
        "Chỉ trưởng nhóm mới có quyền đăng tin tuyển thành viên cho nhóm này.",
      );
    }
  }

  const desiredRoles = v.desiredRoles
    .map((role) => sanitizePlainText(role, 60))
    .filter((role) => role.length > 0);

  const { data: inserted, error } = await supabase
    .from("recruitment_posts")
    .insert({
      author_id: auth.data.userId,
      post_type: v.postType,
      project_group_id: v.projectGroupId,
      major_id: v.majorId,
      project_type: v.projectType,
      title: sanitizePlainText(v.title, 140),
      content: sanitizePlainText(v.content, 1500),
      desired_roles: desiredRoles,
      moderation_status: "pending",
      is_open: true,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return errResult("INTERNAL_ERROR", "Không thể tạo bài đăng tuyển thành viên.");
  }

  revalidatePath("/recruitment");
  revalidatePath("/my-groups");
  revalidatePath("/admin/approvals");

  return okResult({ postId: (inserted as { id: string }).id });
}

export async function closeRecruitmentPostAction(
  rawInput: unknown,
): Promise<ActionResult<{ postId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalized = typeof rawInput === "string" ? { postId: rawInput } : rawInput;
  const parsed = recruitmentPostIdSchema.safeParse(normalized);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Mã bài đăng không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("recruitment_posts")
    .select("id, author_id")
    .eq("id", parsed.data.postId)
    .maybeSingle();

  if (fetchErr) {
    return errResult("INTERNAL_ERROR", "Không thể kiểm tra bài đăng.");
  }
  if (!existing) {
    return errResult("NOT_FOUND", "Không tìm thấy bài đăng.");
  }
  if ((existing as { author_id: string }).author_id !== auth.data.userId) {
    return errResult("FORBIDDEN", "Chỉ tác giả bài đăng mới có quyền đóng bài đăng này.");
  }

  const { error: updateErr } = await supabase
    .from("recruitment_posts")
    .update({ is_open: false })
    .eq("id", parsed.data.postId);

  if (updateErr) {
    return errResult("INTERNAL_ERROR", "Không thể đóng bài đăng.");
  }

  revalidatePath("/recruitment");
  revalidatePath("/my-groups");

  return okResult({ postId: parsed.data.postId });
}
