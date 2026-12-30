"use client";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { usePreferences } from "@/lib/preferences/context";
import { getMessages } from "@/lib/preferences/dictionary";
import { Gallery, Cover, compress } from "./media";
import { Payment, Receipt } from "./payment";
import { BankPayment, Transfers } from "./sepay";
import { SandboxResult, submitSandbox } from "./sandbox-checkout";
import { Extra } from "./extra";
import { Heart, ShoppingBag, RefreshCw } from "lucide-react";
import { change, paymentChanged, readBoard } from "./actions";
import { catalogTitle, money, fold, status, paymentText, productAuthor, productTitle, type Board, type Product, type Run } from "./model";
import { Comments } from "./feedback";
import { Report } from "./report";
import s from "./market.module.css";

function Pages({ items }: { items: ReactNode[] }) {
  const t = getMessages(usePreferences().locale).market;
  const [n, set] = useState(0);
  const end = Math.max(0, Math.ceil(items.length / 6) - 1),
    page = Math.min(n, end);
  return (
    <>
      {!items.length ? (
        <section>{t.noData}</section>
      ) : (
        <div className={s.grid}>{items.slice(page * 6, page * 6 + 6)}</div>
      )}
      {end > 0 && (
        <div className={s.row}>
          <button disabled={!page} onClick={() => set(page - 1)}>
            {t.previous}
          </button>
          {page + 1} / {end + 1}
          <button disabled={page === end} onClick={() => set(page + 1)}>
            {t.next}
          </button>
        </div>
      )}
    </>
  );
}
const shopTabs = ["Khám phá", "Yêu thích", "Của tôi", "Giỏ hàng", "Đơn mua", "Đơn bán"];
const adminTabs = ["Thống kê", "Danh mục", "Sản phẩm", "Đơn hàng", "Giao dịch SePay", "Bình luận & đánh giá", "Nhật ký"];
export function Market({
  admin,
  me,
  initial,
  first,
  sandbox,
}: {
  first?: string;
  sandbox?: { invoice: string; result?: string };
  admin: boolean;
  me: string;
  initial: Board;
}) {
  const { locale } = usePreferences();
  const messages = getMessages(locale);
  const m = messages.market;
  const orderState = (key: string) => {
    switch (key) {
      case "pending": case "accepted": case "done": case "cancelled": return m[key];
      default: return status[key];
    }
  };
  const [data, set] = useState(initial),
    [busy, start] = useTransition();
  const [tab, select] = useState(admin ? "Thống kê" : first || "Khám phá");
  const [edit, editProduct] = useState<Product | null | undefined>();
  const [query, search] = useState(""),
    [category, filter] = useState(""),
    [state, choose] = useState("");
  const [price, range] = useState(""),
    [sort, sortBy] = useState(""),
    [loading, upload] = useState(false);
  const [notice, say] = useState("");
  const [result, setResult] = useState("");
  const { products, orders, categories, feedback, unavailable } = data;
  const [connectionLost, markLost] = useState(false);
  // Capture the device clock difference when the board arrives, not on each tab or page change.
  const [clockOffset, syncClock] = useState<number | null>(null);
  useEffect(() => {
    if (!data.serverTime) return;
    const offset = Date.now() - data.serverTime;
    const timer = window.setTimeout(() => syncClock(offset), 0);
    return () => window.clearTimeout(timer);
  }, [data.serverTime]);
  const watching = tab.startsWith("Đơn") && orders.some(o => o.method === "sepay" && !o.paid_at && o.state === "pending");
  useEffect(() => {
    if (!watching || busy) return;
    let active = true;
    let inFlight = false;
    const pending = Object.fromEntries(orders.filter(o => o.method === "sepay" && !o.paid_at && o.state === "pending")
      .map(o => [o.id, o.payment_issue ?? null]));
    async function refresh() {
      if (document.hidden || inFlight) return;
      inFlight = true;
      try {
        const changed = await paymentChanged(pending);
        if (!active) return;
        if (changed == null) throw Error("status");
        if (changed) {
          const board = await readBoard(admin ? "admin" : "shop");
          if (!board) throw Error("board");
          if (active) set(board);
        }
        if (active) markLost(false);
      } catch {
        if (active) markLost(true);
      }
      inFlight = false;
    }
    // Expired orders can remain pending while the stock sweep is unavailable.
    // Keep polling on the normal interval in that case, without a reload loop.
    if (!orders.some(o => o.expires_at && o.state === "pending" && !o.paid_at &&
      Date.parse(o.expires_at) <= (data.serverTime ?? 0))) void refresh();
    const timer = window.setInterval(refresh, 6000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [admin, watching, busy, orders, data.serverTime]);
  const cart = products.filter((p) => p.qty);
  const demo = cart.some((p) => p.is_demo);
  const mixed = demo && cart.some((p) => !p.is_demo);
  const total = cart.reduce((v, p) => v + p.price * p.qty, 0);
  function go(t: string) {
    select(t);
    editProduct(undefined);
    filter("");
    range("");
    sortBy("");
    search("");
    choose("");
    say("");
    setResult("");
  }
  const run: Run = (op, args, done) => {
    if (busy) return;
    setResult("");
    start(async () => {
      try {
        const error = op ? await change(op, args) : "";
        const board = await readBoard(admin ? "admin" : "shop");
        if (board) set(board);
        if (!error) done?.();
        if (!error && op === "checkout") {
          setResult(args.method === "demo" ? m.wallet :
            args.method === "sepay" ? "Đã tạo đơn SePay" : "Thanh toán khi nhận hàng");
        }
        say(
          error ||
            (!board
              ? "Chưa tải được dữ liệu mới. Hãy làm mới."
              : op === "checkout"
                ? "Đã đặt hàng. Mỗi sản phẩm có một mã đơn riêng."
                : op
                  ? "Đã lưu thay đổi."
                  : "Đã cập nhật."),
        );
      } catch {
        say("Kết nối bị gián đoạn. Hãy làm mới trước khi thử lại.");
      }
    });
  };
  const rows = products.filter(
    (p) =>
      (admin || (tab === "Của tôi" ? p.seller === me : tab === "Yêu thích" ? p.liked : p.available)) &&
      (!state || p.state === state) &&
      (!price ||
        (price === "low"
          ? p.price < 100000
          : price === "mid"
            ? p.price >= 100000 && p.price <= 130000
            : p.price > 130000)) &&
      (!category || category === p.category) &&
      fold(p.title + " " + p.author + " " + p.description).includes(fold(query.trim())),
  );
  if (sort) rows.sort((a, b) => (sort === "asc" ? a.price - b.price : b.price - a.price));
  const canBuy = !unavailable.length && cart.length > 0 && cart.every((p) => p.available && p.qty <= p.stock);
  return (
    <div className={s.market}>
      <div className={s.row}>
        <h1 className="mr-auto">{admin ? "Quản lý chợ sinh viên" : messages.nav.market}</h1>
        <button aria-label={m.refresh} disabled={busy} onClick={() => run("", {})}>
          <RefreshCw size={16} />
        </button>
        {!admin && (
          <button
            className={s.primary}
            onClick={() => {
              go("Của tôi");
              editProduct(null);
            }}
          >
            + {m.sell}
          </button>
        )}
      </div>
      <nav className={s.tabs}>
        {(admin ? adminTabs : shopTabs).map((t, index) => (
          <button key={t} onClick={() => go(t)} aria-pressed={tab === t}>
            {t === "Giỏ hàng" && <ShoppingBag size={16} />}
            {admin ? t : m.tabs[index]}
            {t === "Giỏ hàng" ? " (" + (cart.length + unavailable.length) + ")" : ""}
          </button>
        ))}
      </nav>
      {!busy && notice && result ? (
        <section
          role="status"
          className={s.note}
          ref={(el) => { el?.scrollIntoView({ block: "nearest" }); }}
        >
          <h2>{result}</h2>
          <p>{notice}</p>
          <button onClick={() => { say(""); setResult(""); }}>Đóng</button>
        </section>
      ) : (busy || notice) && (
        <p className={s.note} role="status">
          {busy ? "Đang cập nhật…" : notice}
        </p>
      )}
      <fieldset disabled={busy || loading} key={tab}>
        {watching && connectionLost && <p role="alert" className={s.note}>Chưa cập nhật được thanh toán. Đang kết nối lại, vui lòng không chuyển lần nữa.</p>}
        {admin && tab === "Giao dịch SePay" && <Transfers />}
        {tab === "Thống kê" && (
          <>
            <Report stats={data.stats ?? []} />
            <Extra data={data} />
          </>
        )}
        {tab === "Danh mục" && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                run("category", { name: new FormData(f).get("name") }, () => f.reset());
              }}
            >
              <label>
                Danh mục mới
                <input name="name" required minLength={2} maxLength={48} />
              </label>
              <button className={s.primary}>Thêm danh mục</button>
            </form>
            <div className={s.grid}>
              {categories.map((c) => (
                <form
                  key={c.id + c.name + c.active}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run("category", { id: c.id, name: f.get("name"), active: f.get("active") === "yes" });
                  }}
                >
                  <label>
                    Tên danh mục
                    <input name="name" required minLength={2} maxLength={48} defaultValue={c.name} />
                  </label>
                  <select name="active" aria-label="Hiển thị" defaultValue={c.active ? "yes" : "no"}>
                    <option value="yes">Hiển thị</option>
                    <option value="no">Ẩn cả danh mục</option>
                  </select>
                  <button>Lưu danh mục</button>
                </form>
              ))}
            </div>
          </>
        )}
        {tab === "Nhật ký" && (
          <section>
            <h2>Thao tác quản trị chợ gần đây</h2>
            {data.activity?.length ? (
              data.activity.map((h) => (
                <p key={h.id}>
                  {h.display_name} · {h.label} · {h.subject}
                  <br />
                  <small>{new Date(h.happened).toLocaleString("vi-VN")}</small>
                </p>
              ))
            ) : (
              <small>Chưa có thay đổi.</small>
            )}
          </section>
        )}
        {tab === "Bình luận & đánh giá" && <Comments entries={feedback} me={me} run={run} admin />}
        {edit !== undefined ? (
          <form
            key={edit?.id ?? "new"}
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              const files = fields.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
              fields.delete("photos");
              if (files.length > 4) return say("Chọn tối đa 4 ảnh.");
              upload(true);
              try {
                const images = files.length ? await Promise.all(files.map(compress)) : undefined;
                run(
                  "list",
                  {
                    ...Object.fromEntries(fields),
                    ...(images ? { images } : {}),
                    id: edit?.id ?? null,
                    previous: edit?.stock,
                  },
                  () => editProduct(undefined),
                );
              } catch {
                say("Chọn ảnh JPG, PNG hoặc WebP tối đa 8 MB mỗi ảnh.");
              } finally {
                upload(false);
              }
            }}
          >
            <h2>{edit ? "Sửa sản phẩm" : "Đăng bán"}</h2>
            <label>
              Tên sản phẩm
              <input required name="title" minLength={3} maxLength={100} defaultValue={edit?.title} />
            </label>
            <label>
              Danh mục
              <select name="category" required defaultValue={edit?.category}>
                {categories
                  .filter((c) => c.active)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className={s.row}>
              <label>
                Giá (đồng)
                <input
                  type="number"
                  min="1000"
                  max="100000000"
                  required
                  name="price"
                  defaultValue={edit?.price}
                />
              </label>
              <label>
                Số lượng
                <input type="number" min="0" max="9999" name="qty" required defaultValue={edit?.stock ?? 1} />
              </label>
            </div>
            <label>
              Mô tả và tình trạng
              <textarea
                required
                name="body"
                minLength={5}
                maxLength={800}
                rows={4}
                defaultValue={edit?.description}
              />
            </label>
            <label>
              Ảnh sản phẩm · tối đa 4 ảnh
              <input type="file" name="photos" accept="image/png,image/jpeg,image/webp" multiple />
            </label>
            {edit && <small>Chọn ảnh mới sẽ thay toàn bộ ảnh cũ.</small>}
            <small>Chỉ đăng nội dung bạn có quyền bán. Tin mới và tin sửa đều cần được duyệt.</small>
            <div className={s.row}>
              <button className={s.primary}>Gửi duyệt</button>
              <button type="button" onClick={() => editProduct(undefined)}>
                Hủy
              </button>
            </div>
          </form>
        ) : (
          ["Khám phá", "Yêu thích", "Của tôi", "Sản phẩm"].includes(tab) && (
            <>
              <div className={s.row}>
                <label>
                  <input
                    type="search"
                    placeholder={m.search}
                    aria-label={m.search}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <label>
                  <select aria-label="Lọc danh mục" value={category} onChange={(e) => filter(e.target.value)}>
                    <option value="">{m.categories}</option>
                    {categories
                      .filter((c) => admin || c.active)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  <select aria-label="Khoảng giá" value={price} onChange={(e) => range(e.target.value)}>
                    <option value="">{m.prices}</option>
                    <option value="low">{locale === "vi" ? "Dưới" : "Under"} 100.000 ₫</option>
                    <option value="mid">100.000 – 130.000 ₫</option>
                    <option value="high">{locale === "vi" ? "Trên" : "Over"} 130.000 ₫</option>
                  </select>
                </label>
                <label>
                  <select aria-label="Sắp xếp" value={sort} onChange={(e) => sortBy(e.target.value)}>
                    <option value="">{m.newest}</option>
                    <option value="asc">{m.asc}</option>
                    <option value="desc">{m.desc}</option>
                  </select>
                </label>
                {admin && (
                  <label>
                    <select aria-label="Trạng thái tin" onChange={(e) => choose(e.target.value)}>
                      <option value="">Mọi trạng thái</option>
                      <option value="pending">Chờ duyệt</option>
                      <option value="live">Đang bán</option>
                      <option value="hidden">Đã ẩn</option>
                      <option value="archived">Ngừng bán</option>
                    </select>
                  </label>
                )}
              </div>
              <Pages
                key={query + category + state + price + sort}
                items={rows.map((p) => {
                  const reviews = feedback.filter((f) => f.product === p.id && !f.hidden);
                  const seller = p.is_demo ? [] : feedback.filter((f) => f.seller === p.seller && !f.hidden);
                  return (
                    <article key={p.id}>
                      {admin ? (
                        <>
                          <Gallery p={p} />
                          <h2>{p.title}</h2>
                          {p.photo_count > 0 && (
                            <button
                              onClick={() => {
                                if (confirm("Gỡ toàn bộ ảnh và ẩn tin này?"))
                                  run("clearPhotos", { id: p.id });
                              }}
                            >
                              Gỡ ảnh vi phạm
                            </button>
                          )}
                        </>
                      ) : (
                        <Link className="grid gap-3 hover:text-primary" href={"/market/" + p.id}>
                          <Cover p={p} />
                          <h2>{productTitle(p)}</h2>
                        </Link>
                      )}
                      <span className={s.price}>{money(p.price)}</span>
                      <small>
                        {admin ? p.author : productAuthor(p)}{" "}
                        {seller.length > 0 &&
                          " · ★ " +
                            (seller.reduce((n, r) => n + r.seller_stars, 0) / seller.length).toFixed(1)}{" "}
                        · {m.stock} {p.stock}
                      </small>
                      <p className="whitespace-pre-wrap">{p.description}</p>
                      {!p.available && (
                        <small>
                          {p.state === "pending"
                            ? "Chờ duyệt"
                            : p.state === "live"
                              ? "Tạm ẩn"
                              : status[p.state]}
                        </small>
                      )}
                      <div className={s.row}>
                        {admin ? (
                          p.state !== "archived" && (
                            <>
                              {p.state !== "live" && p.seller !== me && (
                                <button
                                  className={s.primary}
                                  onClick={() => run("moderate", { id: p.id, state: "live" })}
                                >
                                  Duyệt bán
                                </button>
                              )}
                              {p.state !== "hidden" && (
                                <button onClick={() => run("moderate", { id: p.id, state: "hidden" })}>
                                  Ẩn tin
                                </button>
                              )}
                            </>
                          )
                        ) : p.seller === me ? (
                          p.state !== "archived" && (
                            <button
                              onClick={() => {
                                editProduct(p);
                                window.scrollTo(0, 0);
                              }}
                            >
                              Sửa tin
                            </button>
                          )
                        ) : (
                          <>
                            {p.available && p.stock > 0 && (
                              <button
                                className={s.primary}
                                onClick={() => (p.qty ? go("Giỏ hàng") : run("cart", { id: p.id, qty: 1 }))}
                              >
                                {p.qty ? m.cart : m.add}
                              </button>
                            )}
                            <button
                              aria-label={m.favorite}
                              aria-pressed={p.liked}
                              onClick={() => run("like", { id: p.id, liked: !p.liked })}
                            >
                              <Heart size={17} />
                            </button>
                          </>
                        )}
                        {(admin || p.seller === me) && p.state !== "archived" && (
                          <button
                            onClick={() => {
                              if (confirm("Ngừng bán vĩnh viễn tin này?")) run("archive", { id: p.id });
                            }}
                          >
                            Ngừng bán
                          </button>
                        )}
                      </div>
                      {!!reviews.length && (
                        <details>
                          <summary>
                            ★ {(reviews.reduce((sum, f) => sum + f.stars, 0) / reviews.length).toFixed(1)} ·{" "}
                            {reviews.length} đánh giá
                          </summary>
                          <Comments entries={reviews} me={me} run={run} />
                        </details>
                      )}
                    </article>
                  );
                })}
              />
            </>
          )
        )}

        {tab === "Giỏ hàng" && (
          <>
            {unavailable.map((id) => (
              <button key={id} onClick={() => run("cart", { id, qty: 0 })}>
                Xóa sản phẩm đang chờ duyệt khỏi giỏ
              </button>
            ))}
            {!cart.length && !unavailable.length && (
              <section>
                {m.empty}<button onClick={() => go("Khám phá")}>{m.browse}</button>
              </section>
            )}
            {cart.map((p) => (
              <article key={p.id}>
                <h2>{productTitle(p)}</h2>
                <small>
                  {productAuthor(p)} · {money(p.price)} / {m.product}
                </small>
                {(!p.available || p.stock < p.qty) && <b>Tạm ngừng bán hoặc không đủ hàng</b>}
                <div className={s.row}>
                  <button
                    aria-label="Giảm số lượng"
                    disabled={p.qty <= 1}
                    onClick={() => run("cart", { id: p.id, qty: p.qty - 1 })}
                  >
                    −
                  </button>
                  {p.qty}
                  <button
                    aria-label="Tăng số lượng"
                    disabled={p.qty >= Math.min(p.stock, 99)}
                    onClick={() => run("cart", { id: p.id, qty: p.qty + 1 })}
                  >
                    +
                  </button>
                  <b className="mr-auto">{money(p.qty * p.price)}</b>
                  <button onClick={() => run("cart", { id: p.id, qty: 0 })}>{m.remove}</button>
                </div>
              </article>
            ))}
            {mixed && (
              <p className={s.note}>Vui lòng đặt riêng sách của UniMate và sản phẩm của người bán khác.</p>
            )}
            {canBuy && !mixed && (
              <form
                key={demo ? "demo" : "regular"}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (f.get("method") === "fail") {
                    setResult("Chưa tạo đơn");
                    say("Thanh toán thất bại. Giỏ hàng vẫn được giữ.");
                    return;
                  }
                  const quote = Object.fromEntries(cart.map((p) => [p.id, [p.price, p.qty, p.title]]));
                  if (f.get("method") === "sandbox") {
                    setResult("");
                    say("");
                    start(async () => {
                      try { await submitSandbox(quote, say); }
                      catch { say("Không mở được QR SePay. Giỏ hàng vẫn được giữ."); }
                    });
                    return;
                  }
                  run(
                    "checkout",
                    {
                      ...Object.fromEntries(f),
                      quote,
                    },
                    () => go("Đơn mua"),
                  );
                }}
              >
                <h2>{m.total} · {money(total)}</h2>
                <Payment key={demo ? "test" : "sale"} demo={demo} total={total} sepay={!!data.sepayEnabled}
                  sandbox={!!data.sandboxEnabled} clear={() => say("")}>
                {!demo && (
                  <>
                    <label>
                      Điểm hẹn, thời gian và cách liên hệ
                      <textarea
                        required
                        minLength={5}
                        maxLength={180}
                        name="meeting"
                        placeholder="Ví dụ: Sảnh A, 15h thứ Sáu…"
                      />
                    </label>
                    <small>
                      Thông tin này được gửi cho từng người bán và quản trị viên. Mỗi sản phẩm tạo một đơn
                      riêng.
                    </small>
                  </>
                )}
                </Payment>
              </form>
            )}
          </>
        )}
        {tab.startsWith("Đơn") && (
          <>
            {tab === "Đơn mua" && (sandbox || data.sandboxEnabled) &&
              <SandboxResult key={sandbox?.invoice} invoice={sandbox?.invoice} result={sandbox?.result}
                board={data} onRefresh={set} />}
            <div className={s.row}>
              <label>
                <input
                  aria-label="Tìm đơn"
                  placeholder={m.searchOrders}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <label>
                <select aria-label="Lọc đơn" onChange={(e) => choose(e.target.value)}>
                  <option value="">{m.orders}</option>
                  {["pending", "accepted", "done", "cancelled"].map((t) => (
                    <option key={t} value={t}>
                      {orderState(t)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Pages
              key={query + state}
              items={orders
                .filter(
                  (o) =>
                    (admin || (tab === "Đơn mua" ? o.buyer === me : o.seller === me)) &&
                    (!state || state === o.state) &&
                    fold(o.title + o.id + (o.payment_code ?? o.sandbox_invoice ?? "")).includes(fold(query)),
                )
                .map((o) => (
                  <article key={o.id}>
                    <small>
                      #{o.id.slice(0, 8)} ·{" "}
                      {new Date(o.created_at).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                    </small>
                    <h2>
                      {!admin && !o.seller ? catalogTitle(o.title) : o.title} × {o.qty}
                    </h2>
                    <b className={s.price}>{money(o.qty * o.price)}</b>
                    <p>
                      {orderState(o.state)} ·{" "}
                      {paymentText(o, locale)}
                    </p>
                    {(o.payment_code || o.sandbox_invoice) && (
                      <small>{m.paymentCode} · {o.payment_code ?? "#" + o.sandbox_invoice?.slice(-8)}</small>
                    )}
                    {o.method === "sepay" && o.buyer === me && <BankPayment order={o} clockOffset={clockOffset} />}
                    <small>
                      {m.buyer} · {o.buyerName} / {m.seller} · {!admin && !o.seller && !o.sandbox_invoice ? "UniMate" : o.sellerName}
                    </small>
                    {(admin || o.seller) && <p>{o.meeting}</p>}
                    <Receipt o={o} />
                    {o.method !== "sandbox" && ["pending", "accepted"].includes(o.state) && (
                      <div className={s.row}>
                          {o.state === "pending" && (o.method !== "sepay" || o.paid_at) && (admin || o.seller === me) && (
                            <button onClick={() => run("order", { id: o.id, state: "accepted" })}>
                              Xác nhận đơn
                            </button>
                          )}
                          {o.state === "accepted" && (admin || o.buyer === me) && (
                            <button
                              onClick={() => {
                                if (confirm("Xác nhận đã nhận hàng?"))
                                  run("order", { id: o.id, state: "done" });
                              }}
                            >
                              {m.done}
                            </button>
                          )}
                          {!o.paid_at && <button
                            onClick={() => {
                              if (confirm("Hủy đơn và hoàn số lượng vào kho?"))
                                run("order", { id: o.id, state: "cancelled" });
                            }}
                          >
                            {m.cancel}
                          </button>}
                      </div>
                    )}
                    {o.state === "done" && o.buyer === me && !feedback.some((f) => f.purchase === o.id) && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          run("review", { id: o.id, ...Object.fromEntries(new FormData(e.currentTarget)) });
                        }}
                      >
                          {["stars", "sellerStars"].map((k) => (
                          <label key={k}>
                              {locale === "vi" ? (k === "stars" ? "Sản phẩm" : "Người bán") : (k === "stars" ? "Product" : "Seller")}
                            <select name={k}>
                              {[5, 4, 3, 2, 1].map((v) => (
                                <option value={v} key={v}>
                                    {v} {locale === "vi" ? "sao" : v === 1 ? "star" : "stars"}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                        <textarea
                          name="body"
                          required
                          maxLength={800}
                          aria-label={m.reviewText}
                          placeholder="Nhận xét của bạn"
                        />
                        <button>{m.review}</button>
                      </form>
                    )}
                  </article>
                ))}
            />
          </>
        )}
      </fieldset>
    </div>
  );
}
