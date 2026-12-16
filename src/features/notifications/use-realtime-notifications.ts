"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { markAllNotificationsReadAction, markNotificationReadAction } from "./actions";
import { NOTIFICATION_PAGE_SIZE, readNotifications, type NotificationPage } from "./queries";

export function useRealtimeNotifications({
  userId, initial,
}: { userId: string; initial: NotificationPage | null }) {
  const [data, setData] = useState(initial);
  const [page, setPage] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState(initial ? "" : "Không tải được thông báo.");
  const [saving, setSaving] = useState(false);
  const seq = useRef(0);

  const invalidate = useCallback(() => { seq.current++; }, []);
  const refresh = useCallback(async () => {
    const current = ++seq.current;
    const next = await readNotifications(createSupabaseBrowserClient(), userId, unreadOnly, page)
      .catch(() => null);
    if (current !== seq.current) return;
    if (!next) {
      setError("Không tải được thông báo.");
      return;
    }
    if (page && !next.items.length) {
      setData(null);
      setPage(Math.max(0, Math.min(page - 1, Math.ceil(next.total / NOTIFICATION_PAGE_SIZE) - 1)));
      return;
    }
    setData(next);
    setError("");
  }, [userId, unreadOnly, page]);

  useEffect(() => {
    const client = createSupabaseBrowserClient();
    if (!client) return;
    // Coalesce bursts of updates (e.g. mark all read). Keep exact counts beyond the visible page.
    let timer: ReturnType<typeof setTimeout>;
    let connected = false;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 100);
    };
    const channel = client.channel("notifications:" + userId)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "notifications", filter: "recipient_id=eq." + userId,
      }, schedule)
      .subscribe(status => {
        connected = status === "SUBSCRIBED";
        if (connected) schedule();
      });
    schedule();
    window.addEventListener("online", schedule);
    window.addEventListener("focus", schedule);
    const fallback = setInterval(() => {
      if (!connected && !document.hidden && navigator.onLine) schedule();
    }, 8000);
    return () => {
      invalidate();
      clearTimeout(timer);
      clearInterval(fallback);
      window.removeEventListener("online", schedule);
      window.removeEventListener("focus", schedule);
      void client.removeChannel(channel);
    };
  }, [userId, refresh, invalidate]);

  async function markAsRead(id?: string) {
    if (saving) return;
    setSaving(true);
    try {
      const result = id ? await markNotificationReadAction(id) : await markAllNotificationsReadAction();
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      if (unreadOnly && page > 0 && (!id || data?.items.length === 1)) {
        selectPage(id ? page - 1 : 0);
      } else {
        await refresh();
      }
    } catch {
      setError("Chưa cập nhật được trạng thái đã đọc.");
    } finally {
      setSaving(false);
    }
  }

  function selectPage(value: number, unread = unreadOnly) {
    if (value === page && unread === unreadOnly) return;
    seq.current++;
    setError("");
    setData(null);
    setPage(value);
    setUnreadOnly(unread);
  }

  return {
    data, error, saving, page, unreadOnly, refresh, markAsRead, selectPage,
  };
}
