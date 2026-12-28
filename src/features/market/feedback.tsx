"use client";
import { useState, useTransition } from "react";
import { readBoard, change } from "./actions";
import type { Feedback, Run } from "./model";
import s from "./market.module.css";

export function Comments({
  entries,
  me,
  run,
  admin = false,
  post,
}: {
  entries: Feedback[];
  me: string;
  run: Run;
  admin?: boolean;
  post?: string;
}) {
  const [action, set] = useState({ op: "", id: "" });
  const [limit, more] = useState(6);
  const list = admin
    ? [...entries].sort((a, b) => Number(!!b.flags) - Number(!!a.flags))
    : entries.filter((f) => !f.parent);
  const clear = () => set({ op: "", id: "" });
  function form(op: string, id: string, value = "") {
    const hint =
      op === "report"
        ? "Lý do báo cáo"
        : op === "edit"
          ? "Sửa nội dung"
          : id
            ? "Viết trả lời"
            : "Viết bình luận";
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          run(
            op,
            {
              id: op === "comment" ? post : id,
              parent: op === "comment" && id ? id : null,
              body: new FormData(f).get("body"),
            },
            () => {
              f.reset();
              clear();
            },
          );
        }}
      >
        <textarea
          aria-label={hint}
          name="body"
          placeholder={hint}
          minLength={op === "report" ? 3 : 1}
          maxLength={op === "report" ? 300 : 800}
          defaultValue={value}
          required
        />
        <div className={s.row}>
          <button className={s.primary}>
            {op === "report" ? "Gửi báo cáo" : op === "edit" ? "Lưu" : "Gửi bình luận"}
          </button>
          {id && (
            <button type="button" onClick={clear}>
              Hủy
            </button>
          )}
        </div>
      </form>
    );
  }
  function item(f: Feedback) {
    return (
      <article key={f.id}>
        <small>
          {f.authorName} ·{" "}
          {f.stars
            ? "Sản phẩm " + f.stars + " ★ / Người bán " + f.seller_stars + " ★"
            : f.parent
              ? "Trả lời"
              : "Bình luận"}
          {f.hidden && " · Đã ẩn"}
        </small>
        <p>{f.body}</p>
        {admin && (
          <small>
            {f.post ? "Bài đăng" : "Đơn hàng"} #{(f.post || f.purchase).slice(0, 8)}
          </small>
        )}
        {f.flags && <p className={s.note}>Báo cáo · {f.flags}</p>}
        <div className={s.row}>
          {admin ? (
            <>
              <button onClick={() => run("resolve", { id: f.id, hidden: !f.hidden })}>
                {f.hidden ? "Hiện lại" : "Ẩn"}
              </button>
              {f.flags && (
                <button onClick={() => run("resolve", { id: f.id, hidden: f.hidden })}>Bỏ qua báo cáo</button>
              )}
            </>
          ) : (
            <>
              {post && !f.parent && <button onClick={() => set({ op: "comment", id: f.id })}>Trả lời</button>}
              {me === f.author ? (
                <button onClick={() => set({ op: "edit", id: f.id })}>Sửa</button>
              ) : (
                <button onClick={() => set({ op: "report", id: f.id })}>Báo cáo</button>
              )}
            </>
          )}
          {(admin || me === f.author) && (
            <button
              onClick={() => {
                if (confirm("Xóa nội dung và các trả lời liên quan?")) run("remove", { id: f.id }, clear);
              }}
            >
              Xóa
            </button>
          )}
        </div>
        {action.id === f.id && form(action.op, f.id, action.op === "edit" ? f.body : "")}
        {!admin &&
          !f.parent &&
          entries
            .filter((a) => a.parent === f.id)
            .reverse()
            .map(item)}
      </article>
    );
  }
  return (
    <>
      {post && form("comment", "")}
      {!list.length && <small>Chưa có nội dung.</small>}
      {list.slice(0, limit).map(item)}
      {list.length > limit && <button onClick={() => more(limit + 6)}>Xem thêm</button>}
    </>
  );
}
export function Thread({ post, me, initial }: { post: string; me: string; initial?: Feedback[] }) {
  const [open, toggle] = useState(!!initial);
  const [entries, set] = useState<Feedback[]>(initial ?? []),
    [busy, start] = useTransition(),
    [msg, say] = useState("");
  const run: Run = (op, args, done) =>
    start(async () => {
      try {
        const error = op ? await change(op, args) : "";
        if (!error) done?.();
        const board = await readBoard("thread", post);
        set(board?.feedback ?? []);
        say(error || (!board ? "Chưa tải được bình luận." : op ? "Đã lưu." : ""));
      } catch {
        say("Lỗi kết nối. Vui lòng thử lại.");
      }
    });
  return (
    <div className={s.market}>
      {initial ? (
        <h2>Bình luận</h2>
      ) : (
        <button
          aria-expanded={open}
          onClick={() => {
            toggle(!open);
            if (!open) run("", {});
          }}
        >
          Bình luận
        </button>
      )}
      {open && (
        <fieldset disabled={busy}>
          {(busy || msg) && <p role="status">{busy ? "Đang tải…" : msg}</p>}
          <Comments entries={entries} me={me} run={run} post={post} />
        </fieldset>
      )}
    </div>
  );
}
