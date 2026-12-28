import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppBaseUrl } from "@/lib/supabase/env";
import { sanitizeRedirectPath } from "@/lib/security/sanitize";
import { isAllowedStudentEmail } from "@/features/auth/schemas";
import { resolveOAuthDisplayName, resolvePostCallbackRedirect } from "@/features/auth/callback-helpers";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  // Use the same origin as the email link. Next can normalize 127.0.0.1 to localhost.
  const base = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL ? getAppBaseUrl() : origin;
  const oauthError = searchParams.get("error");
  if (oauthError) {
    const reason = oauthError === "access_denied" ? "oauth_cancelled" : "auth_callback_failed";
    return NextResponse.redirect(new URL(`/login?reason=${reason}`, base));
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextPath = sanitizeRedirectPath(searchParams.get("next"), "/dashboard");
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(new URL("/login?reason=unconfigured", base));
  }

  const result = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : null;

  if (!result || result.error) {
    return NextResponse.redirect(new URL("/login?reason=auth_callback_failed", base));
  }

  const user = result.data.user ?? (await supabase.auth.getUser()).data.user;
  if (!user) {
    return NextResponse.redirect(new URL("/login?reason=auth_callback_failed", base));
  }

  if (code && user.email && !isAllowedStudentEmail(user.email)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?reason=domain_not_allowed", base));
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, onboarding_completed, account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (profile && profile.account_status !== "active") {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?reason=suspended", base));
  }

  if (code && profile && !profile.onboarding_completed) {
    const oauthName = resolveOAuthDisplayName(
      user.email,
      profile.display_name,
      user.user_metadata as Record<string, unknown> | null | undefined,
    );
    if (oauthName) {
      await supabase.from("profiles").update({ display_name: oauthName }).eq("id", user.id);
    }
  }

  const destination = resolvePostCallbackRedirect({
    type,
    nextPath,
    onboardingCompleted: Boolean(profile?.onboarding_completed),
  });
  return NextResponse.redirect(new URL(destination, base));
}
