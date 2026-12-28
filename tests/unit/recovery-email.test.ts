import { afterEach, expect, it, vi } from "vitest";
import { deliverRecovery, emailJsConfig } from "@/features/auth/recovery-email";

const generateLink = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ auth: { admin: { generateLink } } }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("sends the verified recipient a single recovery link via EmailJS", async () => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://example.org");
  for (const key of ["SERVICE_ID", "TEMPLATE_ID", "PUBLIC_KEY", "PRIVATE_KEY"]) {
    vi.stubEnv("EMAILJS_" + key, "test");
  }
  const send = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", send);
  const email = "test@example.org";
  generateLink.mockResolvedValue({ data: { properties: { hashed_token: "mock" }, user: { email } } });
  await deliverRecovery("other@example.org");
  expect(send).not.toHaveBeenCalled();
  await deliverRecovery(email);
  expect(send).toHaveBeenCalledTimes(1);
  expect(generateLink).toHaveBeenCalledWith({ type: "recovery", email });
  const params = JSON.parse(send.mock.calls[0]![1].body).template_params;
  expect(params.to_email).toBe(email);
  const link = new URL(params.reset_url);
  expect(link.origin + link.pathname).toBe("https://example.org/auth/callback");
  expect(Object.fromEntries(link.searchParams)).toEqual({
    type: "recovery", token_hash: "mock", next: "/reset-password",
  });
  vi.stubEnv("EMAILJS_PRIVATE_KEY", "");
  expect(emailJsConfig()).toBeNull();
});
