import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export function validSignature(headers: Headers, body: Uint8Array, secret: string, now = Date.now()) {
  const timestamp = headers.get("x-sepay-timestamp") ?? "";
  const signature = headers.get("x-sepay-signature") ?? "";
  if (!secret || !/^\d{10}$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > 300 ||
      !/^sha256=[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(timestamp + ".").update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"));
}

const transaction = z.object({
  id: z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d{0,18}$/)]).transform(String),
  gateway: z.string().trim().min(1).max(80),
  accountNumber: z.string().trim().min(1).max(64),
  subAccount: z.string().trim().max(64).nullish(),
  transactionDate: z.string().regex(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/),
  transferType: z.enum(["in", "out"]),
  transferAmount: z.number().int().positive(),
  content: z.string().max(4096).nullish(),
  code: z.string().max(100).nullish(),
  referenceCode: z.string().trim().max(180).nullish(),
});

export function parseTransfer(raw: Uint8Array) {
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  } catch {
    return null;
  }
  const parsed = transaction.safeParse(body);
  if (!parsed.success) return null;
  const t = parsed.data;
  const when = t.transactionDate.replace(" ", "T") + "+07:00";
  if (!Number.isFinite(Date.parse(when))) return null;
  // Extract a single, complete token. Never infer a payment by the amount alone.
  const memo = (t.content ?? "").toUpperCase();
  const codes = memo.match(/\bUM[A-F0-9]{12}\b/g) ?? [];
  const candidate = codes.length === 1 ? codes[0] : null;
  const code = candidate && (!t.code || t.code.toUpperCase() === candidate) ? candidate : null;
  return { ...t, when, code };
}
