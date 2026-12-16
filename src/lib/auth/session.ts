import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AppRole, AccountStatus } from "@/types/database";
import type { AuthenticatedContext } from "@/types/domain";

/**
 * Verifies the active session via supabase.auth.getUser() (never unverified getSession).
 * Returns null if unauthenticated or if Supabase is not configured.
 */
export const getVerifiedUser = cache(async (): Promise<AuthenticatedContext | null> => {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const [{ data: profile }, { data: roleRow }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, onboarding_completed, account_status")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (!profile || !roleRow) return null;

  const role: AppRole = roleRow?.role === "admin" ? "admin" : "student";
  const accountStatus: AccountStatus =
    profile?.account_status === "suspended" || profile?.account_status === "deletion_requested"
      ? profile.account_status
      : "active";

  return {
    userId: user.id,
    email: user.email ?? "",
    role,
    displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "Sinh viên",
    onboardingCompleted: Boolean(profile?.onboarding_completed),
    accountStatus,
  };
});
