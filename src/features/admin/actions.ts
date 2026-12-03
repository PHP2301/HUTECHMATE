"use server";

import { revalidatePath } from "next/cache";
import { requireAdminActionAuth } from "@/lib/auth/guards";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errResult, okResult, type ActionResult } from "@/types/actions";
import type { SkillRow } from "@/types/database";
import {
  moderateEntitySchema,
  toggleSkillActiveSchema,
  updateUserAccountStatusSchema,
  upsertSkillSchema,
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

export async function moderateEntityAction(
  rawInput: unknown,
): Promise<ActionResult<{ targetId: string; action: string }>> {
  const auth = await requireAdminActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = moderateEntitySchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin kiểm duyệt chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const cleanReason = parsed.data.reason ? sanitizePlainText(parsed.data.reason, 500) : null;

  const { error } = await supabase.rpc("moderate_entity", {
    p_target_type: parsed.data.targetType,
    p_target_id: parsed.data.targetId,
    p_action: parsed.data.action,
    p_reason: cleanReason,
  });

  if (error) {
    const msg = error.message ?? "";
    if (msg.includes("REASON_REQUIRED")) {
      return errResult("VALIDATION_ERROR", "Bắt buộc nhập lý do khi từ chối hoặc ẩn nội dung.", {
        reason: ["Bắt buộc nhập lý do."],
      });
    }
    if (msg.includes("FORBIDDEN")) {
      return errResult("FORBIDDEN", "Bạn không có quyền thực hiện kiểm duyệt.");
    }
    if (msg.includes("TARGET_NOT_FOUND")) {
      return errResult("NOT_FOUND", "Không tìm thấy nội dung cần kiểm duyệt.");
    }
    return errResult("INTERNAL_ERROR", "Không thể thực hiện kiểm duyệt.");
  }

  revalidatePath("/admin");
  revalidatePath("/admin/approvals");
  revalidatePath("/study-groups");
  revalidatePath("/projects");
  revalidatePath("/recruitment");
  return okResult({ targetId: parsed.data.targetId, action: parsed.data.action });
}

export async function updateUserAccountStatusAction(
  rawInput: unknown,
): Promise<ActionResult<{ userId: string; accountStatus: "active" | "suspended" }>> {
  const auth = await requireAdminActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = updateUserAccountStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin cập nhật tài khoản chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  if (parsed.data.userId === auth.data.userId) {
    return errResult("CONFLICT", "Bạn không thể tự khóa tài khoản quản trị của chính mình.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const cleanReason = sanitizePlainText(parsed.data.reason, 500);
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ account_status: parsed.data.accountStatus })
    .eq("id", parsed.data.userId)
    .select("id")
    .maybeSingle();

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể cập nhật trạng thái tài khoản.");
  }
  if (!updated) {
    return errResult("NOT_FOUND", "Không tìm thấy tài khoản người dùng.");
  }

  const adminClient = createSupabaseAdminClient();
  if (adminClient) {
    await adminClient.from("moderation_logs").insert({
      actor_id: auth.data.userId,
      target_type: "profile",
      target_id: updated.id,
      action: parsed.data.accountStatus === "suspended" ? "suspend" : "activate",
      reason: cleanReason,
    });
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return okResult({ userId: updated.id, accountStatus: parsed.data.accountStatus });
}

export async function upsertSkillAction(
  rawInput: unknown,
): Promise<ActionResult<SkillRow>> {
  const auth = await requireAdminActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = upsertSkillSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin kỹ năng chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const cleanName = sanitizePlainText(parsed.data.name, 80);
  const cleanSlug = parsed.data.slug.toLowerCase();

  let savedSkill: SkillRow | null = null;
  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("skills")
      .update({
        slug: cleanSlug,
        name: cleanName,
        category: parsed.data.category,
        is_active: parsed.data.isActive,
      })
      .eq("id", parsed.data.id)
      .select("id, slug, name, category, is_active")
      .maybeSingle();

    if (error) {
      if (error.code === "23505") {
        return errResult("CONFLICT", "Tên kỹ năng hoặc slug đã tồn tại.");
      }
      return errResult("INTERNAL_ERROR", "Không thể cập nhật kỹ năng.");
    }
    if (!data) {
      return errResult("NOT_FOUND", "Không tìm thấy kỹ năng cần cập nhật.");
    }
    savedSkill = data as SkillRow;
  } else {
    const { data, error } = await supabase
      .from("skills")
      .insert({
        slug: cleanSlug,
        name: cleanName,
        category: parsed.data.category,
        is_active: parsed.data.isActive,
      })
      .select("id, slug, name, category, is_active")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        return errResult("CONFLICT", "Tên kỹ năng hoặc slug đã tồn tại.");
      }
      return errResult("INTERNAL_ERROR", "Không thể thêm kỹ năng mới.");
    }
    savedSkill = data as SkillRow;
  }

  const adminClient = createSupabaseAdminClient();
  if (adminClient && savedSkill) {
    await adminClient.from("moderation_logs").insert({
      actor_id: auth.data.userId,
      target_type: "skill",
      target_id: savedSkill.id,
      action: "update_policy",
      reason: `Upsert skill ${savedSkill.name} (${savedSkill.category})`,
    });
  }

  revalidatePath("/admin/skills");
  revalidatePath("/admin/users");
  revalidatePath("/onboarding");
  revalidatePath("/profile");
  return okResult(savedSkill);
}

export async function toggleSkillActiveAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; isActive: boolean }>> {
  const auth = await requireAdminActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = toggleSkillActiveSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin cập nhật kỹ năng không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data, error } = await supabase
    .from("skills")
    .update({ is_active: parsed.data.isActive })
    .eq("id", parsed.data.skillId)
    .select("id, name, is_active")
    .maybeSingle();

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể cập nhật trạng thái kỹ năng.");
  }
  if (!data) {
    return errResult("NOT_FOUND", "Không tìm thấy kỹ năng.");
  }

  const adminClient = createSupabaseAdminClient();
  if (adminClient) {
    await adminClient.from("moderation_logs").insert({
      actor_id: auth.data.userId,
      target_type: "skill",
      target_id: data.id,
      action: "update_policy",
      reason: `${parsed.data.isActive ? "Activate" : "Deactivate"} skill ${data.name}`,
    });
  }

  revalidatePath("/admin/skills");
  revalidatePath("/admin/users");
  revalidatePath("/onboarding");
  revalidatePath("/profile");
  return okResult({ id: data.id, isActive: data.is_active });
}
