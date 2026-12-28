"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { change } from "./actions";
import { Gallery, Cover } from "./media";
import { money, type Product, type Feedback } from "./model";
import s from "./market.module.css";
export function ProductPage({
  p,
  similar,
  own,
  reviews,
}: {
  p: Product;
  similar: Product[];
  own: boolean;
  reviews: Feedback[];
}) {
  const [msg, say] = useState(""),
    [busy, start] = useTransition();
  const router = useRouter();
  return (
    <div className={s.market}>
      <Link className="text-primary" href="/market">
        ← Chợ sinh viên
      </Link>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <Gallery p={p} />
        <section>
          <h1>{p.title}</h1>
          <b className={s.price}>{money(p.price)}</b>
          <small>
            {p.author} · Còn {p.stock}
          </small>
          <p className="whitespace-pre-wrap">{p.description}</p>
          {p.is_demo && (
            <p className={s.note}>Giá và hình minh họa dùng để thử đặt hàng. Không giao sách thật.</p>
          )}
          {p.source_url?.startsWith("https://") && (
            <a className="text-primary" href={p.source_url} rel="noopener noreferrer" target="_blank">
              Đối chiếu tại {new URL(p.source_url).hostname} ↗
            </a>
          )}
          {!own && p.available && (
            <button
              disabled={busy || !p.stock}
              className={s.primary}
              onClick={() =>
                start(async () => {
                  const err = p.qty ? "" : await change("cart", { id: p.id, qty: 1 });
                  if (err) say(err);
                  else {
                    router.push("/market?cart=1");
                    router.refresh();
                  }
                })
              }
            >
              {p.qty ? "Xem giỏ hàng" : p.stock ? "Thêm vào giỏ" : "Đã bán hết"}
            </button>
          )}
          {!own && p.available && !p.is_demo && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const body = new FormData(e.currentTarget).get("text");
                start(async () => {
                  const err = await change("inquire", { id: p.id, body });
                  say(err || "Đã gửi lời mời. Bạn có thể trò chuyện khi người bán đồng ý.");
                });
              }}
            >
              <label>
                Nhắn người bán
                <textarea required minLength={3} maxLength={260} name="text" />
              </label>
              <button disabled={busy}>Gửi yêu cầu chat</button>
              <Link href="/messages">Mở tin nhắn</Link>
            </form>
          )}
          {msg && <p role="status">{msg}</p>}
        </section>
      </div>
      <h2>Đánh giá ({reviews.length})</h2>
      {reviews.slice(0, 10).map((r) => (
        <section key={r.id}>
          <b>
            {r.authorName} · {r.stars} ★
          </b>
          {r.body}
        </section>
      ))}
      {!!similar.length && (
        <>
          <h2>Cùng danh mục</h2>
          <div className={s.grid}>
            {similar.map((a) => (
              <Link key={a.id} href={"/market/" + a.id}>
                <Cover p={a} />
                <p className="mt-3 font-semibold">{a.title}</p>
                <small>{money(a.price)}</small>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
