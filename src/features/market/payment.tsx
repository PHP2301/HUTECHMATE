"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePreferences } from "@/lib/preferences/context";
import { getMessages } from "@/lib/preferences/dictionary";
import { money, orderLabel, paymentText, status, type Order } from "./model";
import s from "./market.module.css";

export function Payment({ demo, total, clear, sepay, sandbox, children }: {
  demo: boolean; total: number; clear: () => void; sepay: boolean; sandbox: boolean; children: ReactNode;
}) {
  const { locale } = usePreferences();
  const t = getMessages(locale).market;
  const [method, set] = useState(demo ? "demo" : "cod");
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    if (method === "demo" || method === "fail")
      void import("qrcode")
        .then((q) => {
          if (!active || !ref.current) return;
          const url = new URL("/payment-demo", location.origin);
          url.searchParams.set("amount", String(total));
          return q.toCanvas(ref.current, url.href, { width: 208, margin: 4, errorCorrectionLevel: "M" });
        })
        .catch(() => fail(true));
    return () => {
      active = false;
    };
  }, [method, total]);
  return (
    <>
      {method !== "sandbox" && children}
      <label>
        {t.payment}
        <select
          name="method"
          value={method}
          onChange={(e) => {
            clear();
            set(e.target.value);
          }}
        >
          {!demo && <option value="cod">{locale === "vi" ? "Tiền mặt khi nhận hàng" : "Cash on delivery"}</option>}
          {!demo && sepay && <option value="sepay">SePay · {locale === "vi" ? "Chuyển khoản QR" : "QR transfer"}</option>}
          {sandbox && <option value="sandbox">SePay · {t.preview}</option>}
          <option value="demo">{t.wallet} · {t.success}</option>
          <option value="fail">{t.wallet} · {t.failure}</option>
        </select>
      </label>
      {method === "sepay" && (
        <p className={s.note}>Thanh toán thật qua tài khoản UniMate. Mỗi đơn có một QR riêng trong Đơn mua, có hiệu lực 15 phút.</p>
      )}
      {(method === "demo" || method === "fail") && (
        <div className="grid justify-items-center gap-2 text-center">
          <b>{t.qr} · {money(total)}</b>
          {failed ? (
            <small>Chưa tạo được QR.</small>
          ) : (
            <canvas ref={ref} className="max-w-full rounded-lg" aria-label={t.qr} />
          )}
          <small>
            {t.scan}
          </small>
        </div>
      )}
      <button className={s.primary}>{method === "sandbox" ? t.openQR : t.submit}</button>
    </>
  );
}
export function Receipt({ o }: { o: Order }) {
  const messages = getMessages(usePreferences().locale).market;
  const [error, set] = useState(false);
  async function save() {
    try {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.create(),
        page = pdf.addPage([595, 842]);
      const c = document.createElement("canvas");
      c.width = 1190;
      c.height = 1684;
      const g = c.getContext("2d")!;
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#20151b";
      g.fillRect(0, 0, c.width, 225);
      g.fillStyle = "#ffb6d5";
      g.font = "bold 60px Arial";
      g.fillText("UniMate", 80, 100);
      g.fillStyle = "#ffffff";
      g.font = "34px Arial";
      g.fillText("PHIẾU ĐƠN HÀNG", 80, 170);
      g.fillStyle = "#231921";
      const lines = [
        o.method === "sandbox" ? "SEPAY SANDBOX · KHÔNG THU TIỀN" :
        o.method === "demo" ? "MÔ PHỎNG · KHÔNG THU TIỀN" : o.method === "sepay"
          ? paymentText(o) + " · " + o.payment_code : "THANH TOÁN KHI NHẬN",
        "Mã đơn  " + o.id,
        "Ngày đặt  " + new Date(o.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
        "Trạng thái  " + status[o.state],
        "Người mua  " + o.buyerName,
        "Người bán  " + o.sellerName,
        o.title,
        o.qty + " × " + money(o.price),
        "Tổng cộng  " + money(o.price * o.qty),
        "Phiếu đối chiếu nội bộ, không thay thế hóa đơn thuế.",
      ];
      lines.forEach((line, i) => {
        g.font = i === 8 ? "bold 46px Arial" : "32px Arial";
        g.fillText(line, 80, 345 + i * 113, 1020);
      });
      const img = await pdf.embedPng(c.toDataURL());
      page.drawImage(img, { width: 595, height: 842 });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }));
      a.download = "UniMate-" + o.id.slice(0, 8) + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch {
      set(true);
    }
  }
  return (
    <>
      <details>
        <summary>{messages.history}</summary>
        {o.timeline?.map((t) => (
          <p key={t.at}>
            {o.method === "sandbox" ? messages.sepayConfirmed : orderLabel(t.label)} · {new Date(t.at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
          </p>
        )) ?? status[o.state]}
      </details>
      <button type="button" onClick={save}>
        {messages.download}
      </button>
      {error && <p className={s.note}>Không tạo được PDF. Vui lòng thử lại.</p>}
    </>
  );
}
