"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Clock3, Copy, CircleCheck } from "lucide-react";
import { recordReconciliation, transferHistory } from "./actions";
import { money, paymentLabels, type Order, type Transfer } from "./model";
import s from "./market.module.css";

export function BankPayment({ order, clockOffset }: { order: Order; clockOffset: number | null }) {
  const [left, setLeft] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState("");
  const { payment, expires_at } = order;
  useEffect(() => {
    if (!expires_at || !payment || clockOffset === null) return;
    const deadline = Date.parse(expires_at) + clockOffset;
    function tick() {
      setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      document.removeEventListener("visibilitychange", tick);
      window.clearInterval(timer);
      window.clearTimeout(first);
    };
  }, [expires_at, payment, clockOffset]);

  if (order.state === "cancelled") return <small>Đơn đã đóng. Nếu đã chuyển tiền, liên hệ quản trị viên kèm mã giao dịch.</small>;
  if (order.paid_at) return <small className="flex items-center gap-1">
    <CircleCheck size={16} /> {new Date(order.paid_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
  </small>;
  if (order.payment_issue) return <p className={s.note}>Không chuyển thêm tiền. Liên hệ quản trị viên kèm mã giao dịch để đối soát.</p>;
  if (!payment || left === 0) return <p className={s.note}>{left === 0 ? "Đã hết hạn." : "QR chưa khả dụng."} Không chuyển tiền.</p>;
  if (left === null) return <small role="status">Đang kiểm tra hạn thanh toán…</small>;
  const { bank, account, holder, memo, qr } = payment;
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2 text-sm">
        <b>VietQR · SePay</b>
        <span className="flex items-center gap-1 font-mono text-primary" role="timer">
          <Clock3 size={15} /> {[Math.floor(left / 60), left % 60].map(v => String(v).padStart(2, "0")).join(":")}
        </span>
      </div>
      {failed ? <small>Chưa tải được QR. Có thể chuyển thủ công theo thông tin bên dưới.</small> :
        <Image unoptimized src={qr} width={228} height={228} alt={"QR chuyển khoản " + memo}
          className="mx-auto h-auto max-w-full rounded-xl bg-white p-2" referrerPolicy="no-referrer"
          onError={() => setFailed(true)} />}
      <div><b>{holder}</b> · {bank}</div>
      {([["Số tài khoản", account], ["Số tiền", String(order.price * order.qty)], ["Nội dung", memo]] as const).map(([name, value]) =>
        <div key={name} className="flex items-center justify-between gap-2">
          <div><small>{name}</small><div className="select-all font-mono font-semibold">{value}</div></div>
          <button type="button" aria-label={"Sao chép " + name} onClick={async () => {
            try { await navigator.clipboard.writeText(value); setCopied("Đã sao chép " + name.toLowerCase()); }
            catch { setCopied("Chạm giữ để sao chép thủ công."); }
          }}><Copy size={15}/></button>
        </div>
      )}
      <small role="status">{copied || "Kiểm tra tên người nhận. Giữ nguyên số tiền và nội dung."}</small>
      <p className={s.note}>Tự cập nhật sau khi nhận tiền. Nếu đã chuyển, không quét lại và không hủy đơn.</p>
    </div>
  );
}

export function Transfers() {
  const [query, search] = useState("");
  const [review, filter] = useState("all");
  const [saving, save] = useState(false);
  const [notice, say] = useState("");
  const [page, go] = useState(0);
  const [attempt, retry] = useState(0);
  const key = JSON.stringify([query, review, page, attempt]);
  const [result, set] = useState<{ key: string; rows: Transfer[] | null }>();
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      const rows = await transferHistory(page, review, query).catch(() => null);
      if (active) set({ key, rows });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [key, page, review, query]);
  const rows = result?.key === key ? result.rows : undefined;
  return <>
    <div className={s.row}>
      <label><input type="search" aria-label="Tìm giao dịch" placeholder="Mã đơn, giao dịch, người bán" maxLength={100}
        value={query} onChange={e => { search(e.target.value); go(0); }} /></label>
      <label><select aria-label="Lọc giao dịch" value={review} onChange={e => { filter(e.target.value); go(0); }}>
        <option value="all">Tất cả giao dịch</option>
        <option value="review">Cần đối soát</option>
        <option value="reviewed">Đã đối soát</option>
        <option value="due">Chờ trả người bán</option>
        <option value="settled">Đã trả người bán</option>
      </select></label>
      <button onClick={() => retry(n => n + 1)}>Tải lại</button>
    </div>
    {notice && <p className={s.note} role="status">{notice}</p>}
    {rows === undefined ? <p role="status">Đang tải giao dịch…</p> : rows === null ?
      <p role="alert">Chưa đọc được lịch sử SePay.</p> : !rows.length ?
      <p>Không có giao dịch phù hợp.</p> :
      rows.slice(0, 10).map(t => <article key={t.transaction_id}>
        <div className={s.row}>
          <b className={s.price}>{money(t.amount)}</b>
          <strong>{paymentLabels[t.outcome]}</strong>
          <small className="ml-auto">{new Date(t.transferred_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</small>
        </div>
        <p>{t.title || "Chưa khớp đơn"} · {t.code ?? "Không có mã hợp lệ"} {t.expected && " · Cần trả " + money(t.expected)}</p>
        <small>SePay #{t.transaction_id} · Tham chiếu {t.reference || "—"} {t.purchase && " · Đơn " + t.purchase}</small>
        {t.seller && <small>Người bán · {t.seller_name} · {t.seller}</small>}
        {t.reviewed_at ?
          <p>Đã đối soát · {t.review_ref} · {new Date(t.reviewed_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>
          : t.settled_at ?
          <p>Đã trả người bán · {t.settlement_ref} · {new Date(t.settled_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>
          : t.outcome === "paid" && t.state !== "done" ? <small>Chờ người mua xác nhận nhận hàng.</small> :
          <form onSubmit={async e => {
            e.preventDefault();
            if (saving) return;
            const ref = String(new FormData(e.currentTarget).get("reference")).trim();
            const payout = t.outcome === "paid";
            if (!confirm(payout
              ? "Bạn đã chuyển " + money(t.amount) + " cho " + t.seller_name + " qua ngân hàng? Thao tác này chỉ ghi sổ."
              : "Đã xử lý giao dịch #" + t.transaction_id + "? Chỉ đóng đối soát, không hoàn tiền hoặc xác nhận đơn.")) return;
            save(true);
            const ok = await recordReconciliation(payout ? "payment" : "review", t.transaction_id, ref).catch(() => false);
            say(ok ? (payout ? "Đã ghi nhận trả người bán." : "Đã lưu đối soát.") :
              "Chưa xác nhận được. Tải lại lịch sử trước khi thực hiện tiếp.");
            save(false);
            retry(n => n + 1);
          }}>
            <label>{t.outcome === "paid" ? "Mã giao dịch đã trả người bán" : "Mã xử lý hoặc hoàn tiền"}
              <input required name="reference" minLength={3} maxLength={80} pattern="[a-zA-Z0-9._\/\-]{3,80}" />
            </label>
            <button disabled={saving}>{t.outcome === "paid" ? "Ghi nhận đã trả" : "Đã đối soát"}</button>
          </form>}
      </article>)}
    {(page > 0 || (rows && rows.length > 10)) && <div className={s.row}>
      <button disabled={!page} onClick={() => go(page - 1)}>Trước</button>
      {page + 1}
      <button disabled={!rows || rows.length <= 10} onClick={() => go(page + 1)}>Sau</button>
    </div>}
  </>;
}
