"use client";
import { useState, useTransition, type ReactNode } from "react";
import { BookOpen, Heart, Package, ShoppingBag, RefreshCw } from "lucide-react";
import { change, readBoard } from "./actions";
import { money, fold, status, type Board, type Product, type Run } from "./model";
import { Comments } from "./feedback";
import { Report } from "./report";
import s from "./market.module.css";

function Pages({ items }: { items: ReactNode[] }) {
  const [n, set] = useState(0);
  const end = Math.max(0, Math.ceil(items.length / 6) - 1),
    page = Math.min(n, end);
  return (
    <>
      {!items.length ? (
        <section>Chưa có nội dung trong mục này.</section>
      ) : (
        <div className={s.grid}>{items.slice(page * 6, page * 6 + 6)}</div>
      )}
      {end > 0 && (
        <div className={s.row}>
          <button disabled={!page} onClick={() => set(page - 1)}>
            Trước
          </button>
          {page + 1} / {end + 1}
          <button disabled={page === end} onClick={() => set(page + 1)}>
            Sau
          </button>
        </div>
      )}
    </>
  );
}
const shopTabs = ["Khám phá", "Yêu thích", "Của tôi", "Giỏ hàng", "Đơn mua", "Đơn bán"];
const adminTabs = ["Thống kê", "Danh mục", "Sản phẩm", "Đơn hàng", "Bình luận & đánh giá"];
export function Market({ admin, me, initial }: { admin: boolean; me: string; initial: Board }) {
  const [data, set] = useState(initial),
    [busy, start] = useTransition();
  const [tab, select] = useState(admin ? "Thống kê" : "Khám phá");
  const [edit, editProduct] = useState<Product | null | undefined>();
  const [query, search] = useState(""),
    [category, filter] = useState(""),
    [state, choose] = useState("");
  const [notice, say] = useState("");
  const { products, orders, categories, feedback, unavailable } = data;
  const cart = products.filter((p) => p.qty);
  const demo = cart.some((p) => p.is_demo);
  const mixed = demo && cart.some((p) => !p.is_demo);
  const total = cart.reduce((v, p) => v + p.price * p.qty, 0);
  function go(t: string) {
    select(t);
    editProduct(undefined);
    filter("");
    search("");
    choose("");
    say("");
  }
  const run: Run = (op, args, done) => {
    if (busy) return;
    start(async () => {
      try {
        const error = op ? await change(op, args) : "";
        const board = await readBoard(admin ? "admin" : "shop");
        if (board) set(board);
        if (!error) done?.();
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
      (!category || category === p.category) &&
      fold(p.title + " " + p.author + " " + p.description).includes(fold(query.trim())),
  );
  const canBuy = !unavailable.length && cart.length > 0 && cart.every((p) => p.available && p.qty <= p.stock);
  return (
    <div className={s.market}>
      <div className={s.row}>
        <h1 className="mr-auto">{admin ? "Quản lý chợ sinh viên" : "Chợ sinh viên"}</h1>
        <button aria-label="Làm mới chợ" disabled={busy} onClick={() => run("", {})}>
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
            + Đăng bán
          </button>
        )}
      </div>
      <nav className={s.tabs}>
        {(admin ? adminTabs : shopTabs).map((t) => (
          <button key={t} onClick={() => go(t)} aria-pressed={tab === t}>
            {t === "Giỏ hàng" && <ShoppingBag size={16} />}
            {t}
            {t === "Giỏ hàng" ? " (" + (cart.length + unavailable.length) + ")" : ""}
          </button>
        ))}
      </nav>
      {(busy || notice) && (
        <p className={s.note} role="status">
          {busy ? "Đang cập nhật…" : notice}
        </p>
      )}
      <fieldset disabled={busy} key={tab}>
        {tab === "Thống kê" && <Report stats={data.stats ?? []} />}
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
        {tab === "Bình luận & đánh giá" && <Comments entries={feedback} me={me} run={run} admin />}
        {edit !== undefined ? (
          <form
            key={edit?.id ?? "new"}
            onSubmit={(e) => {
              e.preventDefault();
              run(
                "list",
                {
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  id: edit?.id ?? null,
                  previous: edit?.stock,
                },
                () => editProduct(undefined),
              );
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
                    placeholder="Tìm sản phẩm, người bán"
                    aria-label="Tìm sản phẩm"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <label>
                  <select aria-label="Lọc danh mục" value={category} onChange={(e) => filter(e.target.value)}>
                    <option value="">Mọi danh mục</option>
                    {categories
                      .filter((c) => admin || c.active)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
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
                key={query + category + state}
                items={rows.map((p) => {
                  const reviews = feedback.filter((f) => f.product === p.id && !f.hidden);
                  const seller = feedback.filter((f) => f.seller === p.seller && !f.hidden);
                  return (
                    <article key={p.id}>
                      <div className={s.art}>
                        <span>{categories.find((c) => c.id === p.category)?.name}</span>
                        {/sách|giáo trình/i.test(p.title) ? <BookOpen /> : <Package />}
                      </div>
                      <h2>{p.title}</h2>
                      <span className={s.price}>{money(p.price)}</span>
                      <small>
                        {p.author}{" "}
                        {seller.length > 0 &&
                          " · ★ " +
                            (seller.reduce((n, r) => n + r.seller_stars, 0) / seller.length).toFixed(1)}{" "}
                        · Còn {p.stock}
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
                                {p.qty ? "Xem giỏ hàng" : "Thêm vào giỏ"}
                              </button>
                            )}
                            <button
                              aria-label="Yêu thích sản phẩm"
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
                Giỏ hàng trống.<button onClick={() => go("Khám phá")}>Xem sản phẩm</button>
              </section>
            )}
            {cart.map((p) => (
              <article key={p.id}>
                <h2>{p.title}</h2>
                <small>
                  {p.author} · {money(p.price)} / sản phẩm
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
                  <button onClick={() => run("cart", { id: p.id, qty: 0 })}>Xóa</button>
                </div>
              </article>
            ))}
            {mixed && (
              <p className={s.note}>Hãy tách sản phẩm mẫu và sản phẩm thật thành hai lần đặt riêng.</p>
            )}
            {canBuy && !mixed && (
              <form
                key={demo ? "demo" : "regular"}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (f.get("method") === "fail") {
                    say("Thanh toán mô phỏng thất bại. Giỏ hàng vẫn được giữ.");
                    return;
                  }
                  run(
                    "checkout",
                    {
                      ...Object.fromEntries(f),
                      quote: Object.fromEntries(cart.map((p) => [p.id, [p.price, p.qty, p.title]])),
                    },
                    () => go("Đơn mua"),
                  );
                }}
              >
                <h2>Tổng cộng · {money(total)}</h2>
                {demo ? (
                  <p className={s.note}>Đơn mẫu được xác nhận tự động. Không thu tiền hay giao hàng.</p>
                ) : (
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
                <label>
                  Thanh toán
                  <select name="method" onChange={() => say("")}>
                    {!demo && <option value="cod">Tiền mặt khi nhận hàng</option>}
                    <option value="demo">Ví thử · Thành công</option>
                    <option value="fail">Ví thử · Thất bại</option>
                  </select>
                </label>
                <small>Ví mô phỏng chỉ dùng để thử nghiệm. Không chuyển tiền thật.</small>
                <button className={s.primary}>Xác nhận đặt hàng</button>
              </form>
            )}
          </>
        )}
        {tab.startsWith("Đơn") && (
          <>
            <div className={s.row}>
              <label>
                <input
                  aria-label="Tìm đơn"
                  placeholder="Tên sản phẩm hoặc mã đơn"
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <label>
                <select aria-label="Lọc đơn" onChange={(e) => choose(e.target.value)}>
                  <option value="">Tất cả đơn</option>
                  {["pending", "accepted", "done", "cancelled"].map((t) => (
                    <option key={t} value={t}>
                      {status[t]}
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
                    fold(o.title + o.id).includes(fold(query)),
                )
                .map((o) => (
                  <article key={o.id}>
                    <small>
                      #{o.id.slice(0, 8)} ·{" "}
                      {new Date(o.created_at).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                    </small>
                    <h2>
                      {o.title} × {o.qty}
                    </h2>
                    <b className={s.price}>{money(o.qty * o.price)}</b>
                    <p>
                      {status[o.state]} ·{" "}
                      {o.method === "demo"
                        ? o.state === "cancelled"
                          ? "Hoàn tiền mô phỏng"
                          : "Đã thanh toán mô phỏng"
                        : "Tiền mặt"}
                    </p>
                    <small>
                      Mua · {o.buyerName} / Bán · {o.sellerName}
                    </small>
                    <p>{o.meeting}</p>
                    <div className={s.row}>
                      {["pending", "accepted"].includes(o.state) && (
                        <>
                          {o.state === "pending" && (admin || o.seller === me) && (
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
                              Đã nhận hàng
                            </button>
                          )}
                          <button
                            onClick={() => {
                              if (confirm("Hủy đơn và hoàn số lượng vào kho?"))
                                run("order", { id: o.id, state: "cancelled" });
                            }}
                          >
                            Hủy đơn
                          </button>
                        </>
                      )}
                    </div>
                    {o.state === "done" && o.buyer === me && !feedback.some((f) => f.purchase === o.id) && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          run("review", { id: o.id, ...Object.fromEntries(new FormData(e.currentTarget)) });
                        }}
                      >
                        {["stars", "sellerStars"].map((k) => (
                          <label key={k}>
                            {k === "stars" ? "Sản phẩm" : "Người bán"}
                            <select name={k}>
                              {[5, 4, 3, 2, 1].map((v) => (
                                <option value={v} key={v}>
                                  {v} sao
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                        <textarea
                          name="body"
                          required
                          maxLength={800}
                          aria-label="Nhận xét"
                          placeholder="Nhận xét của bạn"
                        />
                        <button>Gửi đánh giá</button>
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
