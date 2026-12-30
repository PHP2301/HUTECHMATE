import { paymentConfig } from "@/features/market/sepay-config";
import { parseTransfer, validSignature } from "@/features/market/sepay-webhook";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { readCallback } from "../body";

function reply(status: number) {
  return Response.json({ success: status === 201 }, { status });
}

export async function POST(req: Request) {
  // Keep receiving late transfers if checkout is paused.
  const config = paymentConfig();
  if (!config) return reply(503);
  const raw = await readCallback(req);
  if (typeof raw === "number") return reply(raw);
  if (!validSignature(req.headers, raw, config.secret)) return reply(401);
  const t = parseTransfer(raw);
  if (!t) return reply(400);
  if (t.transferType === "out") return reply(201);
  if (t.accountNumber !== config.account || t.gateway.toLowerCase() !== config.bank.toLowerCase()
    || (t.subAccount ?? "") !== config.subAccount) return reply(403);
  const admin = createSupabaseAdminClient();
  if (!admin) return reply(503);
  const { error } = await admin.rpc("record_sepay_transfer", {
    p_transaction: t.id, p_reference: t.referenceCode || null, p_target: config.target,
    p_amount: t.transferAmount, p_code: t.code, p_when: t.when,
  });
  if (error) {
    console.warn("SePay reconciliation failed", error.code);
    return reply(503);
  }
  return reply(201);
}
