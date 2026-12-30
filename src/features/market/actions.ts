"use server";
import { requireActiveActionAuth, requireAdminActionAuth } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkoutEnabled, paymentConfig } from "./sepay-config";
import { sandboxConfig, sandboxEnabled, sandboxForm, sandboxInvoice } from "./sepay-sandbox";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Board, SandboxReceipt, Transfer } from "./model";
export async function readBoard(mode: "thread" | "shop" | "admin", thread?: string): Promise<Board | null> {
  const user = await requireActiveActionAuth();
  if (!user.ok || (mode === "admin" && user.data.role !== "admin")) return null;
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const config = mode === "thread" ? null : paymentConfig();
  const sweep = config ? await createSupabaseAdminClient()?.rpc("expire_shop_payments") : null;
  const result = mode === "shop"
    ? await client.rpc("shop_with_purchases")
    : await client.rpc("shop_read", { mode, thread: thread ?? null });
  // Older databases can still serve the catalog. Only offer new QR sessions once
  // the server also knows how to create the buyer's order.
  const missingPurchases = mode === "shop" && result.error?.code === "PGRST202";
  const { data } = missingPurchases ? await client.rpc("shop_read", { mode }) : result;
  const board = data as Board | null;
  if (!board || mode === "thread") return board;
  board.sepayEnabled = !!sweep && !sweep.error && checkoutEnabled();
  board.sandboxEnabled = mode === "shop" && !missingPurchases && sandboxEnabled();
  board.serverTime = Date.now();
  for (const o of board.orders) {
    if (o.method !== "sepay") continue;
    if (config && o.buyer === user.data.userId && !o.paid_at && !o.payment_issue &&
        o.state === "pending" && o.payment_code && o.expires_at && Date.parse(o.expires_at) > board.serverTime &&
        config.target === o.payment_target) {
      const memo = [config.prefix, o.payment_code].filter(Boolean).join(" ");
      const params = new URLSearchParams({ bank: config.bank, acc: config.qrAccount, des: memo,
        amount: String(o.price * o.qty), template: "compact" });
      o.payment = { bank: config.bank, account: config.qrAccount, holder: config.holder, memo,
        qr: "https://vietqr.app/img?" + params };
    }
    delete o.payment_target;
  }
  return board;
}

export async function beginSandbox(quote: Record<string, (string | number)[]>) {
  const user = await requireActiveActionAuth();
  const config = sandboxEnabled() && sandboxConfig();
  const admin = config && createSupabaseAdminClient();
  if (!user.ok || !config || !admin) return { error: "Chưa thể mở trang QR SePay." } as const;
  const { data, error } = await admin.rpc("open_sepay_sandbox", {
    p_buyer: user.data.userId, p_merchant: config.merchant, p_quote: quote,
  });
  if (error || !data) return { error: error?.message === "stale_cart"
    ? "Giỏ hàng đã thay đổi. Hãy làm mới chợ và kiểm tra lại."
    : "Chưa tạo được giao dịch SePay." } as const;
  return { form: sandboxForm(config, data.invoice, data.amount) } as const;
}

export async function sandboxReceipt(invoice: string | null): Promise<SandboxReceipt | null> {
  if ((invoice !== null && (typeof invoice !== "string" || !sandboxInvoice.test(invoice))) ||
    !(await requireActiveActionAuth()).ok) return null;
  const client = await createSupabaseServerClient();
  if (!client) throw Error("Unavailable");
  const { data, error } = await client.rpc("read_sepay_sandbox", { p_invoice: invoice });
  if (error) throw Error("Unavailable");
  return data;
}

export async function paymentChanged(pending: Record<string, string | null>) {
  if (!pending || typeof pending !== "object" || !(await requireActiveActionAuth()).ok) return null;
  const client = await createSupabaseServerClient();
  const result = await client?.rpc("sepay_changed", { p_pending: pending });
  return result?.error ? null : result?.data as boolean | undefined;
}

export async function recordReconciliation(kind: "payment" | "review", transaction: string, reference: string) {
  if ((kind !== "payment" && kind !== "review") ||
      typeof transaction !== "string" || !/^\d{1,19}$/.test(transaction) ||
      typeof reference !== "string" || !/^[a-zA-Z0-9._/-]{3,80}$/.test(reference) ||
      !(await requireAdminActionAuth()).ok) return false;
  const client = await createSupabaseServerClient();
  if (!client) return false;
  const procedure = kind === "payment" ? "record_seller_settlement" : "close_sepay_review";
  const result = await client.rpc(procedure, { p_transaction: transaction, p_ref: reference });
  return !result.error;
}

export async function transferHistory(page: number, review: string, query: string): Promise<Transfer[] | null> {
  if (!Number.isSafeInteger(page) || page < 0 || typeof query !== "string" || query.length > 100 ||
      !["all", "review", "reviewed", "due", "settled"].includes(review) || !(await requireAdminActionAuth()).ok) return null;
  const client = await createSupabaseServerClient();
  const result = await client?.rpc("sepay_history", { p_page: page, p_filter: review, p_query: query });
  return result?.data ?? null;
}
export async function change(op: string, args: Record<string, unknown>) {
  const user = await requireActiveActionAuth();
  const client = await createSupabaseServerClient();
  if (!client || !user.ok) return "Vui lòng đăng nhập lại.";
  const sepay = op === "checkout" && args.method === "sepay";
  const config = sepay && checkoutEnabled() ? paymentConfig() : null;
  const admin = config && createSupabaseAdminClient();
  if (sepay && (!config || !admin)) return "SePay chưa sẵn sàng. Vui lòng chọn phương thức khác.";
  const { error } = config && admin
    ? await admin.rpc("checkout_sepay", {
        p_buyer: user.data.userId, p_target: config.target, p_quote: args.quote, p_meeting: args.meeting,
      })
    : await client.rpc("shop_change", { op, args });
  if (!error) return "";
  if (error.message === "stale_cart")
    return "Giá, số lượng hoặc trạng thái đã thay đổi. Kiểm tra lại giỏ hàng.";
  if (error.code === "23505") return "Nội dung này đã tồn tại.";
  return "Không thể lưu. Kiểm tra dữ liệu, quyền thao tác và trạng thái hiện tại.";
}
