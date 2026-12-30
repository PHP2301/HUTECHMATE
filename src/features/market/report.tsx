"use client";
import { useState } from "react";
import { money, type Stats } from "./model";
import s from "./market.module.css";
const labels: Record<string, string> = {
  users: "Sinh viên mới",
  study: "Nhóm học vượt",
  projects: "Nhóm đồ án",
  products: "Sản phẩm đăng",
  orders: "Đơn đặt",
  done: "Đã nhận · tiền mặt",
  demo: "Đã nhận · ví thử",
  sepay: "Đã thanh toán · SePay",
};
export function Report({ stats }: { stats: Stats[] }) {
  const [period, set] = useState("month"),
    [value, pick] = useState(""),
    [metric, select] = useState("orders"),
    [error, say] = useState("");
  const rows = stats.filter((r) => r.day.startsWith(value));
  const grouped = new Map<string, number>();
  for (const r of rows) {
    const key = r.day.slice(0, period === "day" || period === "month" ? 10 : 7);
    grouped.set(
      key,
      (grouped.get(key) ?? 0) +
        (metric === "revenue" ? (r.kind === "done" ? r.revenue : 0) :
          metric === "bank" ? (r.kind === "sepay" ? r.revenue : 0) : r.kind === metric ? r.amount : 0),
    );
  }
  const series = [...grouped].filter(([, n]) => n > 0).slice(-12),
    max = Math.max(1, ...series.map(([, n]) => n));
  async function download() {
    try {
      const { Workbook } = await import("exceljs");
      const wb = new Workbook(),
        ws = wb.addWorksheet("UniMate");
      ws.addRow(["Ngày (Việt Nam)", "Chỉ tiêu", "Số lượng", "Giá trị (đồng)"]);
      rows.forEach((r) => ws.addRow([r.day, labels[r.kind], r.amount, r.revenue]));
      ws.columns.forEach((c) => {
        c.width = 30;
      });
      ws.getRow(1).font = { bold: true };
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([await wb.xlsx.writeBuffer()], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
      );
      a.download = "UniMate-" + (value || "tat-ca") + ".xlsx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch {
      say("Chưa xuất được Excel. Hãy thử lại.");
    }
  }
  return (
    <>
      <div className={s.row}>
        <label>
          Kỳ báo cáo
          <select
            value={period}
            onChange={(e) => {
              set(e.target.value);
              pick("");
            }}
          >
            <option value="day">Ngày</option>
            <option value="month">Tháng</option>
            <option value="year">Năm</option>
          </select>
        </label>
        <label>
          Thời gian
          {period === "year" ? (
            <select value={value} onChange={(e) => pick(e.target.value)}>
              <option value="">Tất cả</option>
              {[...new Set(stats.map((r) => r.day.slice(0, 4)))].map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          ) : (
            <input
              type={period === "day" ? "date" : "month"}
              value={value}
              onChange={(e) => pick(e.target.value)}
            />
          )}
        </label>
        <button onClick={() => pick("")}>Tất cả</button>
        <button className={s.primary} onClick={download}>
          Xuất Excel
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className={s.grid}>
        {Object.entries(labels).map(([k, v]) => (
          <button key={k} aria-pressed={metric === k} onClick={() => select(k)}>
            {v} · {rows.reduce((a, r) => a + (r.kind === k ? r.amount : 0), 0)}
          </button>
        ))}
      </div>
      <section>
        <button aria-pressed={metric === "bank"} onClick={() => select("bank")}>
          SePay · {money(rows.reduce((a, r) => a + (r.kind === "sepay" ? r.revenue : 0), 0))}
        </button>
        <small>Tiền đã nhận qua SePay theo ngày xác nhận, chưa trừ khoản trả người bán. Không tính giao dịch cần đối soát.</small>
        <button aria-pressed={metric === "revenue"} onClick={() => select("revenue")}>
          Tiền mặt · {money(rows.reduce((a, r) => a + (r.kind === "done" ? r.revenue : 0), 0))}
        </button>
        <small>
          Ví mô phỏng · {money(rows.reduce((a, r) => a + (r.kind === "demo" ? r.revenue : 0), 0))}. Tính theo
          ngày nhận hàng, giờ Việt Nam.
        </small>
        <h2>{labels[metric] ?? (metric === "bank" ? "Tiền nhận qua SePay" : "Giá trị tiền mặt")} · 12 mốc có dữ liệu gần nhất</h2>
        {series.length === 0 && <small>Chưa có dữ liệu.</small>}
        {series.map(([day, n]) => (
          <div key={day}>
            <div className={s.row}>
              <span className="mr-auto">{day}</span>
              <b>{metric === "revenue" || metric === "bank" ? money(n) : n}</b>
            </div>
            <progress aria-label={day} value={n} max={max} />
          </div>
        ))}
      </section>
    </>
  );
}
