import "server-only";
import { createHash } from "node:crypto";
import { getSupabaseServiceRoleKey } from "@/lib/supabase/env";

export function paymentConfig() {
  const bank = process.env.SEPAY_BANK?.trim();
  const account = process.env.SEPAY_ACCOUNT?.trim();
  const holder = process.env.SEPAY_HOLDER?.trim();
  const secret = process.env.SEPAY_WEBHOOK_SECRET?.trim();
  const subAccount = process.env.SEPAY_SUB_ACCOUNT?.trim() || "";
  const qrAccount = process.env.SEPAY_QR_ACCOUNT?.trim() || account;
  const prefix = process.env.SEPAY_MEMO_PREFIX?.trim().toUpperCase() || "";
  if (!bank || !/^[a-z0-9]{2,40}$/i.test(bank) || !account || !qrAccount ||
      ![account,qrAccount].every(n => /^[a-z0-9]{4,64}$/i.test(n)) ||
      !holder || !secret || secret.length < 16 || !getSupabaseServiceRoleKey() ||
      !/^[A-Z0-9]{0,25}$/.test(prefix) || (bank.toLowerCase() === "vietinbank" && !prefix.includes("SEVQR"))) return null;
  const target = createHash("sha256").update(JSON.stringify([bank.toLowerCase(),account,subAccount,qrAccount,prefix])).digest("hex");
  return { bank, account, holder, secret, target, subAccount, qrAccount, prefix };
}

export function checkoutEnabled() {
  return process.env.SEPAY_ENABLED?.trim() === "true" && !!paymentConfig();
}
