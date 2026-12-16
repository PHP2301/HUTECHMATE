import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotificationItem } from "@/types/domain";

export interface NotificationPage {
  items: NotificationItem[];
  unread: number;
  total: number;
}

export const NOTIFICATION_PAGE_SIZE = 6;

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
      id: row.id, type: row.type, title: row.title, body: row.body,
      linkPath: row.link_path, isRead: row.is_read, createdAt: row.created_at,
    })),
  };
}
