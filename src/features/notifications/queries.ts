import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotificationItem } from "@/types/domain";
import { catalogTitle, money, orderLabel, sepayConfirmed } from "@/features/market/model";

export interface NotificationPage {
  items: NotificationItem[];
  unread: number;
  total: number;
}

export const NOTIFICATION_PAGE_SIZE = 6;

// Format existing and incoming market messages alike without rewriting history.
function notificationText(row: { type: string; title: string; body: string; link_path: string | null }) {
  const { title, body } = row;
  if (row.type !== "market_order") return { title, body };
  if (row.link_path?.startsWith("/market?orders=buy&sandbox=")) {
    const amount = body?.match(/^(\d+) đ · Mô phỏng, không thu tiền hay giao hàng\.$/);
    if (amount && title === "SePay Sandbox · Thanh toán thử thành công") {
      return { title: sepayConfirmed, body: money(Number(amount[1])) };
    }
  }
  const label = orderLabel(title);
  return { title: label, body: label !== title && body ? catalogTitle(body) : body };
}

export async function readNotifications(
  client: SupabaseClient | null, userId: string, unreadOnly = false, page = 0,
): Promise<NotificationPage | null> {
  if (!client) return null;
  const start = page * NOTIFICATION_PAGE_SIZE;
  let query = client.from("notifications")
    .select("id, type, title, body, link_path, is_read, created_at", { count: "exact" })
    .eq("recipient_id", userId);
  if (unreadOnly) query = query.eq("is_read", false);
  const [rows, unread] = await Promise.all([
    query.order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(start, start + NOTIFICATION_PAGE_SIZE - 1),
    unreadOnly ? null : client.from("notifications").select("id", { count: "exact", head: true })
      .eq("recipient_id", userId).eq("is_read", false),
  ]);
  if (unread?.error || unread?.count === null) return null;
  // A read or deletion in another session can invalidate the last range.
  // PostgREST returns 416 instead of an empty page with an exact count.
  if (page > 0 && rows.status === 416) {
    let remaining = client.from("notifications")
      .select("id", { count: "exact", head: true }).eq("recipient_id", userId);
    if (unreadOnly) remaining = remaining.eq("is_read", false);
    const { count, error } = await remaining;
    if (error || count === null) return null;
    return { items: [], total: count, unread: unread?.count ?? count };
  }
  if (rows.error || !rows.data || rows.count === null) {
    return null;
  }
  return {
    total: rows.count,
    unread: unread?.count ?? rows.count,
    items: rows.data.map(row => ({
      id: row.id, type: row.type, ...notificationText(row),
      linkPath: row.link_path, isRead: row.is_read, createdAt: row.created_at,
    })),
  };
}
