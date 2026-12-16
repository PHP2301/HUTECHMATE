import Link from "next/link";
import {
  ChevronRight,
  BookOpen,
  CheckSquare,
  ClipboardList,
  Flag,
  Users,
} from "lucide-react";
import { PageTransition } from "@/components/motion/page-transition";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ModerationLog } from "@/features/admin/components/moderation-log";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAdminOverviewStats } from "@/features/admin/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Quản trị hệ thống — UniMate",
};

export default async function AdminOverviewPage() {
  const stats = await getAdminOverviewStats();

  const summaryCards = [
    {
      title: "Chờ duyệt",
      value: stats.pendingApprovalsCount,
      href: "/admin/approvals",
      icon: CheckSquare,
      tone: "text-[#B45309]",
    },
    {
      title: "Báo cáo chờ xử lý",
      value: stats.pendingReportsCount,
      href: "/admin/reports",
      icon: Flag,
      tone: "text-[#DC2626]",
    },
    {
      title: "Học phần đang mở",
      value: stats.activeCoursesCount,
      href: "/admin/courses",
      icon: BookOpen,
      tone: "text-primary",
    },
    {
      title: "Tài khoản hoạt động",
      value: stats.activeUsersCount,
      href: "/admin/users",
      icon: Users,
      tone: "text-[#15803D]",
    },
  ];

  return (
    <PageTransition className="space-y-8">
      <PageHeader title="Tổng quan quản trị" />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
        <nav aria-label="Chỉ số quản trị" className="order-first grid grid-cols-2 divide-border overflow-hidden rounded-2xl border border-border bg-surface xl:order-none xl:col-start-2 xl:row-start-1 xl:grid-cols-1 xl:divide-y">
          {summaryCards.map(({ title, value, href, icon: Icon, tone }) => (
            <Link
              key={href}
              href={href}
              className="flex min-w-0 items-center gap-2 border-b border-border px-3 py-3 text-text-primary hover:bg-surface-subtle focus-visible:outline-offset-[-2px] sm:px-4 xl:border-b-0"
            >
              <Icon className={`hidden size-4 shrink-0 sm:block ${tone}`} aria-hidden="true" />
              <span className="min-w-0 flex-1 text-sm font-medium">{title}</span>
              <span className="text-lg font-bold tabular-nums">{value}</span>
              <ChevronRight className="size-3.5 shrink-0 text-text-secondary" aria-hidden="true" />
            </Link>
          ))}
        </nav>

        <Card className="min-w-0 xl:col-start-1 xl:row-start-1">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Nhật ký gần đây</CardTitle>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/reports">Xem tất cả</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {stats.recentLogs.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Chưa có nhật ký kiểm duyệt"
              />
            ) : (
              <ModerationLog items={stats.recentLogs} />
            )}
          </CardContent>
        </Card>
      </div>
    </PageTransition>
  );
}
