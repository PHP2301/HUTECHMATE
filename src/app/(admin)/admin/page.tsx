import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  ClipboardList,
  Flag,
  Users,
} from "lucide-react";
import { PageTransition } from "@/components/motion/page-transition";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAdminOverviewStats } from "@/features/admin/queries";
import { formatRelativeTimeVi } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Quản trị hệ thống — UniMate",
};

export default async function AdminOverviewPage() {
  const stats = await getAdminOverviewStats();

  const summaryCards = [
    {
      title: "Nội dung chờ duyệt",
      value: stats.pendingApprovalsCount,
      subtitle: `${stats.pendingStudyGroupsCount} học vượt · ${stats.pendingProjectGroupsCount} đồ án · ${stats.pendingRecruitmentPostsCount} bài đăng`,
      href: "/admin/approvals",
      cta: "Xem hàng chờ",
      icon: CheckSquare,
      tone: "text-[#B45309]",
    },
    {
      title: "Báo cáo vi phạm",
      value: stats.pendingReportsCount,
      subtitle: "Đang chờ xử lý hoặc xem xét",
      href: "/admin/reports",
      cta: "Xử lý báo cáo",
      icon: Flag,
      tone: "text-[#DC2626]",
    },
    {
      title: "Học phần trong danh mục",
      value: stats.activeCoursesCount,
      subtitle: "Học phần đang kích hoạt",
      href: "/admin/courses",
      cta: "Quản lý & Import",
      icon: BookOpen,
      tone: "text-[#2563EB]",
    },
    {
      title: "Tài khoản đang hoạt động",
      value: stats.activeUsersCount,
      subtitle: "Sinh viên và quản trị viên",
      href: "/admin/users",
      cta: "Người dùng & Kỹ năng",
      icon: Users,
      tone: "text-[#15803D]",
    },
  ];

  return (
    <PageTransition className="space-y-8">
      <PageHeader
        title="Tổng quan quản trị"
        description="Theo dõi hàng chờ kiểm duyệt, báo cáo vi phạm, danh mục học phần và nhật ký hệ thống."
        actions={
          <Button asChild size="sm">
            <Link href="/admin/approvals">
              <span>Kiểm duyệt ngay</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.title} className="flex flex-col justify-between">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-[#64748B]">
                  {card.title}
                </CardTitle>
                <Icon className={`h-4 w-4 shrink-0 ${card.tone}`} strokeWidth={1.75} aria-hidden="true" />
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-3xl font-bold text-[#0F172A]">{card.value}</p>
                  <p className="mt-1 text-xs text-[#64748B]">{card.subtitle}</p>
                </div>
                <Link
                  href={card.href}
                  className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  <span>{card.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>Nhật ký kiểm duyệt gần đây</CardTitle>
            <p className="mt-1 text-xs text-[#64748B]">
              10 thao tác kiểm duyệt, cập nhật chính sách hoặc xử lý báo cáo mới nhất.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/reports">Xem tất cả</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {stats.recentLogs.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Chưa có nhật ký kiểm duyệt"
              description="Các thao tác duyệt nội dung, khóa tài khoản hoặc cập nhật danh mục sẽ xuất hiện tại đây."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Người thực hiện</th>
                    <th className="px-4 py-3 font-semibold">Hành động</th>
                    <th className="px-4 py-3 font-semibold">Đối tượng</th>
                    <th className="px-4 py-3 font-semibold">Lý do</th>
                    <th className="px-4 py-3 font-semibold">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                  {stats.recentLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-3 font-medium text-[#0F172A]">{log.actorName}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{log.action}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">{log.targetType}</td>
                      <td className="px-4 py-3 text-xs text-[#0F172A] max-w-xs break-words">
                        {log.reason ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {formatRelativeTimeVi(log.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </PageTransition>
  );
}
