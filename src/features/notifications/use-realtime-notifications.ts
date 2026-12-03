"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { NotificationType } from "@/types/database";
import type { NotificationItem } from "@/types/domain";
import { markAllNotificationsReadAction, markNotificationReadAction } from "./actions";

interface RawRealtimeNotificationRow {
  id: string;
  recipient_id: string;
  type: NotificationType;
  title: string;
  body: string;
  link_path: string | null;
  is_read: boolean;
  created_at: string;
}

export interface UseRealtimeNotificationsOptions {
  userId: string | null;
  initialItems: NotificationItem[];
}

export interface UseRealtimeNotificationsResult {
  notifications: NotificationItem[];
  unreadCount: number;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

function mapNotificationRow(row: RawRealtimeNotificationRow): NotificationItem {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    linkPath: row.link_path,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

export function useRealtimeNotifications({
  userId,
  initialItems,
}: UseRealtimeNotificationsOptions): UseRealtimeNotificationsResult {
  const [prevInitialItems, setPrevInitialItems] = useState<NotificationItem[]>(initialItems);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialItems);

  if (initialItems !== prevInitialItems) {
    setPrevInitialItems(initialItems);
    setNotifications(initialItems);
  }

  useEffect(() => {
    if (!userId) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    let cancelled = false;

    const syncLatestNotifications = async (): Promise<void> => {
      const { data } = await supabase
        .from("notifications")
        .select("id, recipient_id, type, title, body, link_path, is_read, created_at")
        .eq("recipient_id", userId)
        .order("created_at", { ascending: false })
        .limit(30);

      if (cancelled || !data) {
        return;
      }

      const fresh = (data as RawRealtimeNotificationRow[]).map(mapNotificationRow);
      setNotifications(fresh);
    };

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${userId}`,
        },
        (payload: RealtimePostgresChangesPayload<RawRealtimeNotificationRow>) => {
          if (cancelled) {
            return;
          }
          const row = payload.new as RawRealtimeNotificationRow;
          if (!row?.id) {
            return;
          }
          const item = mapNotificationRow(row);
          setNotifications((prev) => {
            if (prev.some((existing) => existing.id === item.id)) {
              return prev;
            }
            return [item, ...prev];
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${userId}`,
        },
        (payload: RealtimePostgresChangesPayload<RawRealtimeNotificationRow>) => {
          if (cancelled) {
            return;
          }
          const row = payload.new as RawRealtimeNotificationRow;
          if (!row?.id) {
            return;
          }
          const updated = mapNotificationRow(row);
          setNotifications((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          );
        },
      )
      .subscribe((status) => {
        if (!cancelled && status === "SUBSCRIBED") {
          void syncLatestNotifications();
        }
      });

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const unreadCount = useMemo(
    () => notifications.reduce((acc, item) => (item.isRead ? acc : acc + 1), 0),
    [notifications],
  );

  const markAsRead = useCallback(async (notificationId: string): Promise<void> => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === notificationId ? { ...item, isRead: true } : item)),
    );
    const res = await markNotificationReadAction(notificationId);
    if (!res.ok) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === notificationId ? { ...item, isRead: false } : item)),
      );
    }
  }, []);

  const markAllAsRead = useCallback(async (): Promise<void> => {
    let snapshot: NotificationItem[] = [];
    setNotifications((prev) => {
      snapshot = prev;
      return prev.map((item) => ({ ...item, isRead: true }));
    });
    const res = await markAllNotificationsReadAction();
    if (!res.ok) {
      setNotifications(snapshot);
    }
  }, []);

  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
  };
}
