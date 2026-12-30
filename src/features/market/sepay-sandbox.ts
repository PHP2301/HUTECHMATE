import "server-only";
import { timingSafeEqual } from "node:crypto";
import { SePayPgClient } from "sepay-pg-node";
import { z } from "zod";
import { getAppBaseUrl, getSupabaseServiceRoleKey } from "@/lib/supabase/env";

export const sandboxInvoice = /^UMTEST[A-F0-9]{20}$/;

export function sandboxConfig() {
  const merchant = process.env.SEPAY_PG_MERCHANT_ID?.trim();
  const secret = process.env.SEPAY_PG_SECRET_KEY?.trim();
  const ipn = process.env.SEPAY_PG_IPN_SECRET?.trim();
  if (!merchant || !secret || !ipn || secret === ipn || ipn.length < 16 ||
    secret.startsWith("spsk_live_") || !getSupabaseServiceRoleKey()) return null;
  const base = process.env.SEPAY_PG_RETURN_ORIGIN?.trim() || getAppBaseUrl();
  if (!URL.canParse(base)) return null;
  const url = new URL(base);
  const local = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((!local && url.protocol !== "https:") || url.username || url.password) return null;
  return { merchant, secret, ipn, origin: url.origin };
}

export function sandboxEnabled() {
  return process.env.SEPAY_PG_SANDBOX_ENABLED === "true" && !!sandboxConfig();
}

export function sandboxForm(config: NonNullable<ReturnType<typeof sandboxConfig>>, invoice: string, amount: number) {
  if (!sandboxInvoice.test(invoice) || !Number.isSafeInteger(amount) || amount <= 0) throw Error("Invalid sandbox quote");
  const client = new SePayPgClient({ env: "sandbox", merchant_id: config.merchant, secret_key: config.secret });
  const url = client.checkout.initCheckoutUrl();
  if (url !== "https://pay-sandbox.sepay.vn/v1/checkout/init") throw Error("Invalid sandbox URL");
  const back = config.origin + "/market?orders=buy&sandbox=" + invoice + "&payment=";
  const fields = client.checkout.initOneTimePaymentFields({
    payment_method: "BANK_TRANSFER",
    order_invoice_number: invoice,
    order_amount: amount,
    currency: "VND",
    order_description: "UniMate Sandbox " + invoice,
    success_url: back + "success",
    error_url: back + "error",
    cancel_url: back + "cancel",
  });
  // Keep SDK field order intact. Only the public checkout fields cross the server boundary.
  return { url, fields: Object.entries(fields).map(([name, value]) => [name, String(value)] as const) };
}

export function authenticIPN(header: string | null, secret: string) {
  if (!header || !secret) return false;
  const value = Buffer.from(header);
  const expected = Buffer.from(secret);
  return value.length === expected.length && timingSafeEqual(value, expected);
}

const vnd = z.union([
  z.number(),
  z.string().regex(/^[0-9]{1,16}(?:\.0{1,2})?$/).transform(Number),
]).pipe(z.number().int().positive());

export const paymentIPN = z.object({
  notification_type: z.literal("ORDER_PAID"),
  order: z.object({
    order_id: z.string().trim().min(1).max(128),
    order_invoice_number: z.string().regex(sandboxInvoice),
    order_status: z.literal("CAPTURED"),
    order_currency: z.literal("VND"),
    order_amount: vnd,
  }),
  transaction: z.object({
    transaction_id: z.string().trim().min(1).max(128),
    payment_method: z.literal("BANK_TRANSFER"),
    transaction_type: z.literal("PAYMENT"),
    transaction_status: z.literal("APPROVED"),
    transaction_currency: z.literal("VND"),
    transaction_amount: vnd,
  }),
}).refine(({ order, transaction }) => order.order_amount === transaction.transaction_amount);
