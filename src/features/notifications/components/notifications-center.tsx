"use client";

import Link from "next/link";
import { ArrowUpRight, Bell, Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { useRealtimeNotifications } from "@/features/notifications/use-realtime-notifications";
import { cn } from "@/lib/utils/cn";
import { formatRelativeTimeVi } from "@/lib/utils/format";
import type { NotificationItem } from "@/types/domain";

import { NOTIFICATION_PAGE_SIZE, type NotificationPage } from "../queries";

export function NotificationsCenter({ userId, initial }: {userId: string; initial: NotificationPage | null}) {
  const { data, error, saving, page, unreadOnly, refresh, selectPage, markAsRead } =
    useRealtimeNotifications({ userId, initial });

  function renderList(items: NotificationItem[], emptyTitle: string) {
    if (items.length === 0) {
      return <EmptyState icon={Bell} title={emptyTitle} className="rounded-none border-0" />;
    }

    return (
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li
            key={item.id}
            className={cn(
              "grid grid-cols-[0.5rem_minmax(0,1fr)_auto] items-start gap-2 px-3 py-3 sm:gap-3 sm:px-5",
              !item.isRead && "bg-primary-container/40",
            )}
          >
            <span
              className={cn("mt-2 size-2 rounded-full", !item.isRead && "bg-primary")}
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="wrap-break-word text-sm font-semibold text-text-primary">
                {!item.isRead && <span className="sr-only">Chưa đọc: </span>}
                {item.title}
              </p>
              {item.body && item.body !== item.title && (
                <p className="wrap-break-word text-sm text-text-secondary">{item.body}</p>
              )}
              <time dateTime={item.createdAt} className="text-xs text-text-secondary">
                {formatRelativeTimeVi(item.createdAt)}
              </time>
            </div>
            <div className="flex items-center gap-0.5">
              {!item.isRead && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Đánh dấu đã đọc"
                  title="Đánh dấu đã đọc"
                  disabled={saving}
                  onClick={() => void markAsRead(item.id)}
                >
                  <Check className="size-4" aria-hidden="true" />
                </Button>
              )}
              {item.linkPath && (
                <Button asChild variant="ghost" size="icon">
                  <Link
                    href={item.linkPath}
                    aria-label="Xem chi tiết"
                    title="Xem chi tiết"
                    onClick={() => {
                      if (!item.isRead) void markAsRead(item.id);
                    }}
                  >
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Tabs value={unreadOnly ? "unread" : "all"} onValueChange={value => selectPage(0, value === "unread")} className="rounded-2xl border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-2.5 sm:px-4">
        <TabsList aria-label="Lọc thông báo">
          <TabsTrigger value="all" disabled={saving}>Tất cả</TabsTrigger>
          <TabsTrigger value="unread" disabled={saving}>Chưa đọc ({data?.unread ?? "…"})</TabsTrigger>
        </TabsList>
        {(data?.unread ?? 0) > 0 && (
          <Button type="button" variant="ghost" size="sm" className="max-sm:px-2" disabled={saving} onClick={() => void markAsRead()}>
            <CheckCheck className="hidden size-4 sm:block" aria-hidden="true" />
            Đọc tất cả
          </Button>
        )}
      </div>
      {error && (
        <div role="alert" className="flex items-center justify-between gap-2 px-4 py-3 text-sm text-error">
          {error}
          <Button variant="outline" size="sm" onClick={() => void refresh()}>Thử lại</Button>
        </div>
      )}
      <TabsContent value={unreadOnly ? "unread" : "all"} className="mt-0">
        {data ? renderList(data.items, unreadOnly ? "Không có thông báo chưa đọc" : "Chưa có thông báo")
          : !error && <p role="status" className="p-4 text-sm">Đang tải…</p>}
      </TabsContent>
      {data && (
        <Pagination
          ariaLabel="Các trang thông báo"
          page={page + 1}
          pageSize={NOTIFICATION_PAGE_SIZE}
          totalCount={data.total}
          disabled={saving}
          onPageChange={(nextPage) => selectPage(nextPage - 1)}
          className="border-t border-border p-3 sm:px-5"
        />
      )}
    </Tabs>
  );
}
