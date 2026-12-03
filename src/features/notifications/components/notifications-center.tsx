"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { useRealtimeNotifications } from "@/features/notifications/use-realtime-notifications";
import { cn } from "@/lib/utils/cn";
import { formatRelativeTimeVi } from "@/lib/utils/format";
import type { NotificationItem } from "@/types/domain";

export interface NotificationsCenterProps {
  userId: string;
  initialItems: NotificationItem[];
}

export function NotificationsCenter({
  userId,
  initialItems,
}: NotificationsCenterProps) {
  const { notifications, unreadCount, markAsRead, markAllAsRead } =
    useRealtimeNotifications({
      userId,
      initialItems,
    });

  const unreadItems = React.useMemo(
    () => notifications.filter((item) => !item.isRead),
    [notifications],
  );

  const renderList = (items: NotificationItem[], emptyTitle: string, emptyDescription: string) => {
    if (items.length === 0) {
      return (
        <EmptyState
          icon={Bell}
          title={emptyTitle}
          description={emptyDescription}
        />
      );
    }

    return (
      <div className="space-y-2.5">
        {items.map((item) => (
          <Card
            key={item.id}
            className={cn(
              "transition-colors",
              !item.isRead && "border-[#BFDBFE] bg-[#EFF6FF]/40",
            )}
          >
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                  {!item.isRead && <Badge variant="primary">Chưa đọc</Badge>}
                </div>
                <p className="text-sm leading-relaxed text-[#64748B]">{item.body}</p>
                <p className="text-xs text-[#64748B]">
                  {formatRelativeTimeVi(item.createdAt)}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {item.linkPath && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (!item.isRead) {
                        void markAsRead(item.id);
                      }
                    }}
                  >
                    <Link href={item.linkPath}>
                      <span>Xem chi tiết</span>
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </Button>
                )}
                {!item.isRead && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void markAsRead(item.id)}
                  >
                    Đánh dấu đã đọc
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <Tabs defaultValue="all">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="all">
              Tất cả ({notifications.length})
            </TabsTrigger>
            <TabsTrigger value="unread">
              Chưa đọc ({unreadCount})
            </TabsTrigger>
          </TabsList>

          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void markAllAsRead()}
            >
              <CheckCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Đánh dấu tất cả đã đọc</span>
            </Button>
          )}
        </div>

        <TabsContent value="all">
          {renderList(
            notifications,
            "Chưa có thông báo nào",
            "Thông báo duyệt nhóm, yêu cầu tham gia và kết nối sẽ hiển thị tại đây.",
          )}
        </TabsContent>

        <TabsContent value="unread">
          {renderList(
            unreadItems,
            "Không có thông báo chưa đọc",
            "Bạn đã xem hết các thông báo mới nhất.",
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
