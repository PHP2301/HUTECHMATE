"use client";

import { useEffect, useState } from "react";
import { beginSandbox, sandboxReceipt } from "./actions";
import { money, sepayConfirmed, type SandboxReceipt } from "./model";
import s from "./market.module.css";

export async function submitSandbox(quote: Record<string, (string | number)[]>, onError: (error: string) => void) {
  const result = await beginSandbox(quote);
  if (!result.form) return onError(result.error);

  // A native POST navigates to the hosted checkout, outside the cart's React form.
  const form = document.createElement("form");
  form.hidden = true;
  form.action = result.form.url;
  form.method = "POST";
  for (const [name, value] of result.form.fields) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
  // Keep the form connected until the browser has started navigation.
  window.setTimeout(() => form.remove(), 1000);
}

export function SandboxResult({ invoice, result }: { invoice?: string; result?: string }) {
  const [receipt, show] = useState<SandboxReceipt | null>();
  const [offline, markOffline] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    let target = invoice ?? null;
    async function refresh() {
      if (!active) return;
      try {
        const row = await sandboxReceipt(target);
        if (!active) return;
        show(row);
        markOffline(false);
        if (row?.status !== "pending") return;
        target = row.invoice;
        timer = window.setTimeout(refresh, 6000);
      } catch {
        if (active) markOffline(true);
      }
    }
    void refresh();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [invoice, attempt]);

  if (offline) return <section role="status">Chưa kiểm tra được giao dịch.
    <button onClick={() => retry(n => n+1)}>Kiểm tra lại</button>
  </section>;
  if (!receipt) return invoice ? <p role="status">{receipt === null
    ? "Không tìm thấy giao dịch của bạn." : "Đang kiểm tra giao dịch SePay…"}</p> : null;
  // Redirect flags are display hints only. Only the authenticated IPN can set paid.
  const message = receipt.status === "paid" ? sepayConfirmed
    : receipt.status === "expired" ? "Giao dịch SePay đã hết hạn"
    : result === "cancel" ? "Bạn đã rời trang thanh toán"
    : result === "error" ? "SePay báo lỗi, chưa xác nhận thanh toán"
    : "Đang chờ SePay xác nhận";
  return (
    <section role="status" className={s.note}>
      <h2>{message}</h2>
      <b>{money(receipt.amount)} · {receipt.units} sản phẩm</b>
      <details>
        <summary>#{receipt.invoice.slice(-8)} · {new Date(receipt.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</summary>
        <small>Mã giao dịch · {receipt.invoice}</small>
      </details>
    </section>
  );
}
