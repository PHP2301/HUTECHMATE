import type { Board } from "./model";
import { money } from "./model";
import s from "./market.module.css";
export function Extra({ data }: { data: Board }) {
  const completed = data.orders.filter((o) => o.state === "done" &&
    (o.method === "cod" || (o.method === "sepay" && o.paid_at)));
  const months = new Map<string, number>(),
    top = new Map<string, number>();
  completed.forEach((o) => {
    top.set(o.title, (top.get(o.title) || 0) + o.qty);
    if (o.method !== "cod") return;
    const month = new Date(o.completed_at!).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "2-digit",
      timeZone: "Asia/Ho_Chi_Minh",
    });
    months.set(month, (months.get(month) || 0) + o.qty * o.price);
  });
  const byMonth = [...months].sort(([a], [b]) => b.localeCompare(a)).slice(0, 12);
  const best = [...top].sort(([, a], [, b]) => b - a).slice(0, 5);
  return (
    <div className={s.grid}>
      {[byMonth, best].map((rows, i) => (
        <section key={i}>
          <h2>{i ? "Bán chạy · Số cuốn và sản phẩm" : "Tiền mặt theo tháng"}</h2>
          <small>{i ? "Đơn đã nhận qua SePay và tiền mặt." : "Đơn tiền mặt đã nhận trên toàn chợ."}</small>
          {!rows.length && <small>{i ? "Chưa có sản phẩm đã giao." : "Chưa có đơn tiền mặt hoàn tất."}</small>}
          {rows.map(([k, v]) => (
            <div key={k}>
              {k} · {i ? v : money(v)}
              <progress aria-label={k} value={v} max={Math.max(...rows.map((r) => r[1]))} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
