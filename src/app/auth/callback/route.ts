import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppBaseUrl } from "@/lib/supabase/env";
import { sanitizeRedirectPath } from "@/lib/security/sanitize";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  // Use the same origin as the email link. Next can normalize 127.0.0.1 to localhost.
  const base = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL ? getAppBaseUrl() : origin;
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
  return NextResponse.redirect(new URL(
    result && !result.error ? nextPath : "/login?reason=auth_callback_failed", base,
  ));
}
