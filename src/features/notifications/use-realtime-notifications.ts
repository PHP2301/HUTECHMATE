"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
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

  // Changing the filter or page should not tear down the user's live subscription.
  const refreshCurrentPage = useEffectEvent(refresh);
  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 0);
    return () => {
      clearTimeout(timer);
      invalidate();
    };
  }, [refresh, invalidate]);

  useEffect(() => {
    const client = createSupabaseBrowserClient();
    if (!client) return;
    // Coalesce bursts of updates (e.g. mark all read). Keep exact counts beyond the visible page.
    let timer: ReturnType<typeof setTimeout>;
    let channel: RealtimeChannel | undefined;
    let disposed = false;
    let connected = false;
    const schedule = () => {
      if (disposed) return;
      clearTimeout(timer);
      timer = setTimeout(() => void refreshCurrentPage(), 100);
    };
    // The first join must already carry the session for the recipient's RLS policy.
    // A socket join alone does not mean Postgres accepted the subscription.
    void client.realtime.setAuth().then(() => {
      if (disposed) return;
      channel = client.channel("notifications:" + userId, {
        config: { postgres_changes_options: { wait: true, timeout: 5000 } },
      });
      channel
        .on("postgres_changes", {
          event: "*", schema: "public", table: "notifications", filter: "recipient_id=eq." + userId,
        }, schedule)
        .on("system", {}, ({ status }) => {
          if (status === "error") connected = false;
        })
        .subscribe(status => {
          connected = status === "SUBSCRIBED";
          if (connected) schedule(); // Catch changes during initial join or reconnect.
        });
    }).catch(() => { connected = false; });

    const catchUp = () => {
      if (!document.hidden && navigator.onLine) schedule();
    };
    window.addEventListener("online", catchUp);
    window.addEventListener("focus", catchUp);
    document.addEventListener("visibilitychange", catchUp);
    const fallback = setInterval(() => {
      if (!connected) catchUp();
    }, 5000);
    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(fallback);
      window.removeEventListener("online", catchUp);
      window.removeEventListener("focus", catchUp);
      document.removeEventListener("visibilitychange", catchUp);
      if (channel) void client.removeChannel(channel);
    };
  }, [userId]);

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
