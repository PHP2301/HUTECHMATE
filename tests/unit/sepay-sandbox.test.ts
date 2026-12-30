// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/sepay/sandbox/ipn/route";
import { sandboxConfig, sandboxEnabled, sandboxForm } from "@/features/market/sepay-sandbox";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));

const key = "fixture-only-ipn-secret";
const merchantSecret = "spsk_test_fixture_only";
const invoice = "UMTEST0123456789ABCDEF0000";
const order = { order_id:"order1",order_invoice_number:invoice,order_status:"CAPTURED",order_currency:"VND",order_amount:"50000.00" };
const transaction = { transaction_id:"t1",payment_method:"BANK_TRANSFER",transaction_type:"PAYMENT",
  transaction_status:"APPROVED",transaction_amount:"50000",transaction_currency:"VND" };
const valid = { notification_type:"ORDER_PAID", order, transaction };

function ipn(patch: object = {}, secret = key) {
  return POST(new Request("https://shop.example.test/api/sepay/sandbox/ipn",{
    method:"POST", headers: { "content-type":"application/json; charset=utf-8", "x-secret-key":secret },
    body:JSON.stringify({...valid,...patch}),
  }));
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture-only");
  vi.stubEnv("SEPAY_PG_SANDBOX_ENABLED", "true");
  vi.stubEnv("SEPAY_PG_MERCHANT_ID", "sandbox-merchant");
  vi.stubEnv("SEPAY_PG_SECRET_KEY", merchantSecret);
  vi.stubEnv("SEPAY_PG_IPN_SECRET", key);
  vi.stubEnv("SEPAY_PG_RETURN_ORIGIN", "https://shop.example.test");
  rpc.mockReset().mockResolvedValue({data:"paid",error:null});
});
afterEach(() => vi.unstubAllEnvs());

it("signs a cart total for the sandbox only and does not serialize secrets", () => {
  expect(sandboxEnabled()).toBe(true);
  const form = sandboxForm(sandboxConfig()!, invoice, 50000);
  expect(form.url).toBe("https://pay-sandbox.sepay.vn/v1/checkout/init");
  expect(Object.fromEntries(form.fields)).toMatchObject({
    merchant:"sandbox-merchant", payment_method:"BANK_TRANSFER",order_invoice_number:invoice,order_amount:"50000",
    currency:"VND",operation:"PURCHASE",signature:expect.any(String),
    success_url:"https://shop.example.test/market?orders=buy&sandbox="+invoice+"&payment=success",
  });
  expect(JSON.stringify(form)).not.toContain(merchantSecret);
  expect(JSON.stringify(form)).not.toContain(key);
  expect(()=>sandboxForm(sandboxConfig()!,invoice,0)).toThrow();
});

it("stays disabled with missing, live, or reused keys", async () => {
  for (const secret of ["","spsk_live_fixture",key]) {
    vi.stubEnv("SEPAY_PG_SECRET_KEY",secret);
    expect(sandboxEnabled()).toBe(false);
    expect((await ipn()).status).toBe(503);
  }
});

it("refuses an incorrect IPN secret, wrong currency, mismatched amounts, and non-payments", async () => {
  expect((await ipn({},merchantSecret)).status).toBe(401);
  for (const patch of [
    {notification_type:"TRANSACTION_VOID"}, {order:{...order,order_status:"PENDING"}},
    {order:{...order,order_invoice_number:"UM0123456789AB"}}, {order:{...order,order_currency:"USD"}},
    {transaction:{...transaction,transaction_currency:"USD"}}, {transaction:{...transaction,transaction_amount:"50000.01"}},
    {transaction:{...transaction,transaction_amount:"49999"}}, {transaction:{...transaction,transaction_status:"DECLINED"}},
    {transaction:{...transaction,payment_method:"CARD"}},
  ]) expect((await ipn(patch)).status).toBe(422);
  expect((await ipn({large:"1".repeat(33000)})).status).toBe(413);
  expect(rpc).not.toHaveBeenCalled();
});

it("acknowledges verified sandbox payments and retries without calling the bank RPC", async () => {
  expect((await ipn()).status).toBe(200);
  expect(rpc).toHaveBeenCalledWith("confirm_sepay_sandbox",{
    p_invoice:invoice,p_merchant:"sandbox-merchant",p_amount:50000,p_order:"order1",p_transaction:"t1",
  });
  rpc.mockResolvedValueOnce({data:"duplicate"});
  expect((await ipn()).status).toBe(200);
  rpc.mockResolvedValueOnce({data:"mismatch"});
  expect((await ipn()).status).toBe(422);
  rpc.mockResolvedValueOnce({error:{code:"unavailable"}});
  expect((await ipn()).status).toBe(503);
});
