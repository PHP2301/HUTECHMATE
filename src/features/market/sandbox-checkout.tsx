"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { beginSandbox, readBoard, sandboxReceipt } from "./actions";
import { money, type Board, type SandboxReceipt } from "./model";
import { usePreferences } from "@/lib/preferences/context";
import { getMessages } from "@/lib/preferences/dictionary";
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

export function SandboxResult({ invoice, result, board, onRefresh }: {
  invoice?: string; result?: string; board: Board; onRefresh: (next: Board) => void;
}) {
  const { locale } = usePreferences();
  const m = getMessages(locale).market;
  const needsRefresh = useEffectEvent((id: string) =>
    !board.orders.some(order => order.sandbox_invoice === id));
  const updateBoard = useEffectEvent(onRefresh);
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
        if (row?.status === "paid" && needsRefresh(row.invoice)) {
          const next = await readBoard("shop");
          if (!active) return;
          if (!next) throw new Error("board");
          updateBoard(next);
        }
        show(row);
        markOffline(false);
        if (row?.status !== "pending") return;
        target = row.invoice;
        timer = window.setTimeout(refresh, 3000);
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

  if (offline) return <section role="status">{m.checkFailed}
    <button onClick={() => retry(n => n+1)}>{m.checkAgain}</button>
  </section>;
  if (!receipt) return invoice ? <p role="status">{receipt === null
    ? m.notFound : m.checking}</p> : null;
  // Redirect flags are display hints only. Only the authenticated IPN can set paid.
  const message = receipt.status === "paid" ? m.sepayConfirmed
    : receipt.status === "expired" ? (locale === "vi" ? "Giao dịch SePay đã hết hạn" : "SePay payment expired")
    : result === "cancel" ? (locale === "vi" ? "Bạn đã rời trang thanh toán" : "You left checkout")
    : result === "error" ? (locale === "vi" ? "SePay báo lỗi, chưa xác nhận thanh toán" : "SePay error, payment unconfirmed")
    : m.waiting;
  return (
    <section role="status" className={s.note}>
      <h2>{message}</h2>
      <b>{money(receipt.amount)} · {receipt.units} {locale === "vi" ? m.product : receipt.units === 1 ? "item" : "items"}</b>
      <details>
        <summary>#{receipt.invoice.slice(-8)} · {new Date(receipt.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</summary>
        <small>{m.code} · {receipt.invoice}</small>
      </details>
    </section>
  );
}
