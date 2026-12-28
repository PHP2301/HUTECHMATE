import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAppBaseUrl } from "@/lib/supabase/env";

export function emailJsConfig() {
  const service_id = process.env.EMAILJS_SERVICE_ID?.trim();
  const template_id = process.env.EMAILJS_TEMPLATE_ID?.trim();
  const user_id = process.env.EMAILJS_PUBLIC_KEY?.trim();
  const accessToken = process.env.EMAILJS_PRIVATE_KEY?.trim();
  return service_id && template_id && user_id && accessToken
    ? { service_id, template_id, user_id, accessToken }
    : null;
}

function sanitizeEmailJsError(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(/\S+@\S+/g, "[redacted]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

export async function deliverRecovery(email: string) {
  const targetEmail = email.trim().toLowerCase();
  const config = emailJsConfig();
  const client = createSupabaseAdminClient();
  if (!client || !config) throw Error("recovery_config");
  const { data, error } = await client.auth.admin.generateLink({ type: "recovery", email: targetEmail });
  const verifiedEmail = data?.user?.email?.trim().toLowerCase();
  if (error || !data?.properties?.hashed_token || verifiedEmail !== targetEmail) {
    if (error?.code !== "user_not_found") console.warn("Recovery link unavailable", error?.status, error?.code ?? "");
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
    body: JSON.stringify({ ...config, template_params: { to_email: verifiedEmail, reset_url: link.href } }),
  });
  if (!result.ok) {
    const rawDetail = typeof result.text === "function" ? await result.text().catch(() => "") : "";
    const detail = sanitizeEmailJsError(rawDetail);
    console.warn("EmailJS recovery failed", result.status, detail || "(no response body)");
  }
}
