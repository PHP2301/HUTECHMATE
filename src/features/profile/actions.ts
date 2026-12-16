"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireActiveActionAuth } from "@/lib/auth/guards";
import { sanitizeHttpUrl, sanitizePlainText } from "@/lib/security/sanitize";
import { enforceServerRateLimit } from "@/lib/security/rate-limit";
import { errResult, okResult, type ActionResult } from "@/types/actions";
import { accountDeletionRequestSchema, profileUpdateSchema } from "./schemas";

function zodFieldErrors(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_form";
    map[key] = [...(map[key] ?? []), issue.message];
  }
  return map;
}

/**
 * Updates student profile & skills. Deliberately ignores/never accepts any role field
 * to guarantee privilege escalation is impossible from profile endpoints.
 */
export async function saveProfileAction(
  rawInput: unknown,
  options?: { completeOnboarding?: boolean },
): Promise<ActionResult<{ redirectTo: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  // Strip any injected role property defensively
  const sanitizedRaw =
    rawInput && typeof rawInput === "object"
      ? Object.fromEntries(Object.entries(rawInput).filter(([k]) => k !== "role" && k !== "account_status"))
      : rawInput;

  const parsed = profileUpdateSchema.safeParse(sanitizedRaw);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin hồ sơ chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const allowed = await enforceServerRateLimit("save_profile", 60, 15);
  if (!allowed) {
    return errResult("RATE_LIMITED", "Bạn cập nhật hồ sơ quá nhanh. Vui lòng thử lại sau ít phút.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const v = parsed.data;
  const githubUrl = sanitizeHttpUrl(v.githubUrl);
  const portfolioUrl = sanitizeHttpUrl(v.portfolioUrl);
  if (v.githubUrl && !githubUrl) {
    return errResult("VALIDATION_ERROR", "Liên kết GitHub phải bắt đầu bằng https:// hoặc http://.", {
      githubUrl: ["URL GitHub không hợp lệ."],
    });
  }
  if (v.portfolioUrl && !portfolioUrl) {
    return errResult("VALIDATION_ERROR", "Liên kết Portfolio phải bắt đầu bằng https:// hoặc http://.", {
      portfolioUrl: ["URL Portfolio không hợp lệ."],
    });
  }

  const payload = {
    p_profile: {
      display_name: sanitizePlainText(v.displayName, 80),
      university_id: v.universityId,
      faculty_id: v.facultyId,
      major_id: v.majorId,
      academic_year: v.academicYear,
      preferred_role: sanitizePlainText(v.preferredRole, 80),
      interested_project_type: v.interestedProjectType,
      bio: v.bio ? sanitizePlainText(v.bio, 600) : null,
      github_url: githubUrl,
      portfolio_url: portfolioUrl,
      student_code: v.studentCode ? sanitizePlainText(v.studentCode, 32) : null,
      phone: v.phone ? sanitizePlainText(v.phone, 24) : null,
    },
    p_skill_ids: [...new Set(v.skillIds)],
    p_complete_onboarding: options?.completeOnboarding === true,
  };
  const { error } = await supabase.rpc("save_student_profile", payload);
  if (error?.code === "PGRST202" && error.message.includes("save_student_profile")) {
    // Pre-0014 databases only. Keep existing proficiency and add before removing skills.
    const userId = auth.data.userId;
    const { phone, student_code, ...profile } = payload.p_profile;
    const { data: previous, error: readError } = await supabase.from("user_skills")
      .select("skill_id").eq("user_id", userId);
    if (readError || !previous) return errResult("INTERNAL_ERROR", "Không thể đọc kỹ năng hiện tại.");
    const selected = payload.p_skill_ids;
    const removed = previous.map(row => row.skill_id).filter(id => !selected.includes(id));
    const added = selected.filter(id => !previous.some(row => row.skill_id === id));
    if (added.length) {
      const result = await supabase.from("user_skills").insert(
        added.map(skill_id => ({ user_id: userId, skill_id, proficiency: 3 })),
      );
      if (result.error) return errResult("INTERNAL_ERROR", "Không thể thêm kỹ năng đã chọn.");
    }
    const contact = await supabase.from("profile_private").update({ phone, student_code })
      .eq("user_id", userId).select("user_id").single();
    if (contact.error) return errResult("INTERNAL_ERROR", "Không thể lưu thông tin liên hệ. Kiểm tra lại kỹ năng sau khi tải lại.");
    const saved = await supabase.from("profiles").update({
      ...profile, ...(payload.p_complete_onboarding ? { onboarding_completed: true } : {}),
    }).eq("id", userId).select("id").single();
    if (saved.error) return errResult("INTERNAL_ERROR", "Không thể lưu thông tin học tập. Liên hệ và kỹ năng có thể đã được cập nhật.");
    if (removed.length) {
      const result = await supabase.from("user_skills").delete().eq("user_id", userId).in("skill_id", removed);
      if (result.error) return errResult("INTERNAL_ERROR", "Đã lưu hồ sơ nhưng chưa gỡ được kỹ năng cũ.");
    }
  } else if (error) {
    if (error.message.includes("INVALID_SKILLS")) {
      return errResult("VALIDATION_ERROR", "Hãy chọn lại kỹ năng đang hoạt động.");
    }
    if (error.message.includes("INVALID_ACADEMIC_PATH")) {
      return errResult("VALIDATION_ERROR", "Vui lòng kiểm tra lại trường, khoa và ngành.");
    }
    return errResult("INTERNAL_ERROR", "Chưa lưu được hồ sơ. Vui lòng thử lại.");
  }

  revalidatePath("/profile");
  revalidatePath("/onboarding");
  revalidatePath("/dashboard");
  return okResult({ redirectTo: options?.completeOnboarding ? "/dashboard" : "/profile" });
}

export async function requestAccountDeletionAction(
  rawInput: unknown,
): Promise<ActionResult<{ message: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = accountDeletionRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Xác nhận xóa tài khoản không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { error } = await supabase.rpc("request_account_deletion");
  if (error) {
    return errResult("INTERNAL_ERROR", "Chưa ghi nhận yêu cầu xóa. Vui lòng thử lại.");
  }
  await supabase.auth.signOut();

  return okResult({
    message: "Yêu cầu xóa tài khoản đã được ghi nhận và phiên đăng nhập đã đóng.",
  });
}
