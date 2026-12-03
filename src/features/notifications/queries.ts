import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { NotificationType } from "@/types/database";
import type { NotificationItem } from "@/types/domain";

interface RawNotificationRow {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link_path: string | null;
  is_read: boolean;
  created_at: string;
}

export async function listMyNotifications(
  userId: string,
  limit = 30,
): Promise<NotificationItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 100);
  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, title, body, link_path, is_read, created_at")
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error || !data) {
    return [];
  }

  return (data as RawNotificationRow[]).map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    linkPath: row.link_path,
    isRead: row.is_read,
    createdAt: row.created_at,
  }));
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return 0;
  }

  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .eq("is_read", false);

  if (error || typeof count !== "number") {
    return 0;
  }

  return count;
}
