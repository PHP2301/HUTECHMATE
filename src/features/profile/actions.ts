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

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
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
      ...(options?.completeOnboarding ? { onboarding_completed: true } : {}),
    })
    .eq("id", auth.data.userId);

  if (profileError) {
    return errResult("INTERNAL_ERROR", "Không thể lưu hồ sơ. Vui lòng kiểm tra trường, khoa và ngành học.");
  }

  const { error: privateError } = await supabase
    .from("profile_private")
    .update({
      student_code: v.studentCode ? sanitizePlainText(v.studentCode, 32) : null,
      phone: v.phone ? sanitizePlainText(v.phone, 24) : null,
    })
    .eq("user_id", auth.data.userId);

  if (privateError) {
    return errResult("INTERNAL_ERROR", "Không thể cập nhật thông tin liên hệ riêng tư.");
  }

  const uniqueSkillIds = Array.from(new Set(v.skillIds));
  await supabase.from("user_skills").delete().eq("user_id", auth.data.userId);
  if (uniqueSkillIds.length > 0) {
    const { error: skillInsertError } = await supabase.from("user_skills").insert(
      uniqueSkillIds.map((skillId) => ({
        user_id: auth.data.userId,
        skill_id: skillId,
        proficiency: 3,
      })),
    );
    if (skillInsertError) {
      return errResult("INTERNAL_ERROR", "Không thể lưu danh sách kỹ năng.");
    }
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

  const nowIso = new Date().toISOString();
  await supabase
    .from("profile_private")
    .update({ deletion_requested_at: nowIso })
    .eq("user_id", auth.data.userId);

  await supabase
    .from("profiles")
    .update({ account_status: "deletion_requested" })
    .eq("id", auth.data.userId);

  await supabase.auth.signOut();

  return okResult({
    message: "Yêu cầu xóa tài khoản đã được ghi nhận và phiên đăng nhập đã đóng.",
  });
}
