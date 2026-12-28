import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAppBaseUrl } from "@/lib/supabase/env";

export function emailJsConfig() {
  const {
    EMAILJS_SERVICE_ID: service_id,
    EMAILJS_TEMPLATE_ID: template_id,
    EMAILJS_PUBLIC_KEY: user_id,
    EMAILJS_PRIVATE_KEY: accessToken,
  } = process.env;
  return service_id && template_id && user_id && accessToken
    ? { service_id, template_id, user_id, accessToken }
    : null;
}

export async function deliverRecovery(email: string) {
  const config = emailJsConfig();
  const client = createSupabaseAdminClient();
  if (!client || !config) throw Error("recovery_config");
  const { data, error } = await client.auth.admin.generateLink({ type: "recovery", email });
  if (error || !data?.properties?.hashed_token || data.user.email?.toLowerCase() !== email) {
    if (error?.code !== "user_not_found") console.warn("Recovery link unavailable", error?.status);
    return;
  }
  const link = new URL("/auth/callback", getAppBaseUrl());
  link.searchParams.set("type", "recovery");
  link.searchParams.set("token_hash", data.properties.hashed_token);
  link.searchParams.set("next", "/reset-password");
  const result = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...config, template_params: { to_email: data.user.email, reset_url: link.href } }),
  });
  if (!result.ok) console.warn("EmailJS recovery failed", result.status);
}
