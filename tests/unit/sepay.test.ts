// @vitest-environment node
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/sepay/webhook/route";
import { checkoutEnabled } from "@/features/market/sepay-config";
import { parseTransfer } from "@/features/market/sepay-webhook";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));
const secret = "test-fixture-only-webhook";
const sample = {
  id: 101, accountNumber: "0012345", gateway: "Vietcombank", transactionDate: "2026-12-10 18:25:13",
  transferType: "in", transferAmount: 55000, referenceCode: "ref1", content: "CT um12ABCDEF3400 CA",
  code: null, subAccount: null,
};
function request(data = {}, key = secret, age = 0) {
  const body = JSON.stringify({ ...sample, ...data }, null, 2);
  const timestamp = String(Math.floor(Date.now()/1000) - age);
  const hash = createHmac("sha256",key).update(timestamp + "." + body).digest("hex");
  return new Request("https://example.test/api/sepay/webhook", { method:"POST", body, headers: {
    "Content-Type":"application/json", "X-SePay-Timestamp": timestamp, "X-SePay-Signature":"sha256=" + hash,
  }});
}
beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "local-test");
  vi.stubEnv("SEPAY_BANK", sample.gateway);
  vi.stubEnv("SEPAY_ACCOUNT", sample.accountNumber);
  vi.stubEnv("SEPAY_HOLDER", "TEST ONLY");
  vi.stubEnv("SEPAY_WEBHOOK_SECRET", secret);
  vi.stubEnv("SEPAY_ENABLED","true");
  rpc.mockReset().mockResolvedValue({ error: null });
});
afterEach(() => vi.unstubAllEnvs());
it("fails closed without complete server configuration", async () => {
  expect(checkoutEnabled()).toBe(true);
  vi.stubEnv("SEPAY_WEBHOOK_SECRET","");
  expect(checkoutEnabled()).toBe(false);
  expect((await POST(request())).status).toBe(503);
  expect(rpc).not.toHaveBeenCalled();
});
it("authenticates exact signed JSON, including whitespace, even after checkout is paused", async () => {
  vi.stubEnv("SEPAY_ENABLED","false");
  expect(checkoutEnabled()).toBe(false);
  const res = await POST(request());
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({success:true});
  expect(rpc).toHaveBeenCalledWith("record_sepay_transfer", {
    p_transaction:"101",p_reference:"ref1",p_target:expect.any(String),p_amount:55000,
    p_code:"UM12ABCDEF3400",p_when:"2026-12-10T18:25:13+07:00",
  });
});
it("rejects invalid signatures, stale requests, wrong accounts, and malformed amounts", async () => {
  expect((await POST(request({}, "other"))).status).toBe(401);
  expect((await POST(request({},secret,310))).status).toBe(401);
  expect((await POST(request({accountNumber:"00000"}))).status).toBe(403);
  expect((await POST(request({gateway:"AnotherBank"}))).status).toBe(403);
  expect((await POST(request({subAccount:"OTHER"}))).status).toBe(403);
  expect((await POST(request({transferAmount:-1}))).status).toBe(400);
  expect((await POST(request({transferType:"out"}))).status).toBe(201);
  expect(rpc).not.toHaveBeenCalled();
});
it("does not infer missing, ambiguous or conflicting codes", () => {
  for (const patch of [
    { content: "Bank transfer" }, { content: "UM12ABCDEF3400X" },
    { content: "UM12ABCDEF3400 UM12ABCDEF3401" }, { code: "UM12ABCDEF3401" },
  ]) {
    expect(parseTransfer(Buffer.from(JSON.stringify({...sample, ...patch})))?.code).toBeNull();
  }
});
it("returns a retriable status when storage fails", async () => {
  rpc.mockResolvedValue({error:{code:"test"}});
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try { expect((await POST(request())).status).toBe(503); }
  finally { warn.mockRestore(); }
});
