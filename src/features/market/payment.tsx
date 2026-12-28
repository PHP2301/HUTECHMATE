"use client";
import { useEffect, useRef, useState } from "react";
import { money, status, type Order } from "./model";
import s from "./market.module.css";

export function Payment({ demo, total, clear }: { demo: boolean; total: number; clear: () => void }) {
  const [method, set] = useState(demo ? "demo" : "cod");
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    if (method !== "cod")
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
      <label>
        Thanh toán
        <select
          name="method"
          value={method}
          onChange={(e) => {
            clear();
            set(e.target.value);
          }}
        >
          {!demo && <option value="cod">Tiền mặt khi nhận hàng</option>}
          <option value="demo">Ví thử · Thành công</option>
          <option value="fail">Ví thử · Thất bại</option>
        </select>
      </label>
      {method !== "cod" && (
        <div className="grid justify-items-center gap-2 text-center">
          <b>QR mô phỏng · {money(total)}</b>
          {failed ? (
            <small>Chưa tạo được QR.</small>
          ) : (
            <canvas ref={ref} className="max-w-full rounded-lg" aria-label="QR mô phỏng" />
          )}
          <small>
            Quét bằng camera để xem số tiền. Quay lại đây bấm xác nhận để thử kết quả. Không chuyển tiền thật.
          </small>
        </div>
      )}
    </>
  );
}
export function Receipt({ o }: { o: Order }) {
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
        o.method === "demo" ? "MÔ PHỎNG · KHÔNG THU TIỀN" : "THANH TOÁN KHI NHẬN",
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
        <summary>Lịch sử đơn</summary>
        {o.timeline?.map((t) => (
          <p key={t.at}>
            {t.label} · {new Date(t.at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
          </p>
        )) ?? status[o.state]}
      </details>
      <button type="button" onClick={save}>
        Tải phiếu PDF
      </button>
      {error && <p className={s.note}>Không tạo được PDF. Vui lòng thử lại.</p>}
    </>
  );
}
