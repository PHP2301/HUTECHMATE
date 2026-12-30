import { authenticIPN, paymentIPN, sandboxConfig } from "@/features/market/sepay-sandbox";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { readCallback } from "../../body";

function reply(status: number) {
  return Response.json({ success: status === 200 }, { status });
}

export async function POST(request: Request) {
  const config = sandboxConfig();
  if (!config) return reply(503);
  if (!authenticIPN(request.headers.get("x-secret-key"), config.ipn)) return reply(401);
  const raw = await readCallback(request);
  if (typeof raw === "number") return reply(raw);
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  } catch {
    return reply(400);
  }
  const parsed = paymentIPN.safeParse(payload);
  if (!parsed.success) return reply(422);
  const { order, transaction } = parsed.data;
  const admin = createSupabaseAdminClient();
  if (!admin) return reply(503);
  const { data, error } = await admin.rpc("confirm_sepay_sandbox", {
    p_invoice: order.order_invoice_number, p_merchant: config.merchant,
    p_amount: order.order_amount, p_order: order.order_id, p_transaction: transaction.transaction_id,
  });
  if (error) return reply(503);
  return reply(data === "paid" || data === "duplicate" ? 200 : 422);
}
