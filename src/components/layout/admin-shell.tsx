"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingBag,
  ArrowLeft,
  BookOpen,
  CheckSquare,
  Flag,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AuthenticatedContext } from "@/types/domain";
import { logoutAction } from "@/features/auth/actions";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { BrandMark } from "./brand-mark";

interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "Tổng quan quản trị", icon: ShieldCheck, exact: true },
  { href: "/admin/approvals", label: "Duyệt nội dung", icon: CheckSquare },
  { href: "/admin/courses", label: "Học phần", icon: BookOpen },
  { href: "/admin/users", label: "Người dùng", icon: Users },
  { href: "/admin/market", label: "Chợ & thống kê", icon: ShoppingBag },
  { href: "/admin/reports", label: "Báo cáo vi phạm", icon: Flag },
];

function AdminNavList({
  user,
  onNavigate,
}: {
  user?: AuthenticatedContext | null;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-5">
        <nav aria-label="Điều hướng quản trị" className="space-y-1">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[44px] sm:min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary-container text-primary"
                    : "text-text-primary hover:bg-surface-subtle",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-primary" : "text-text-secondary",
                  )}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border pt-4">
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="flex min-h-[44px] sm:min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Quay lại bảng điều khiển</span>
          </Link>
        </div>
      </div>

      <div className="border-t border-border pt-4 space-y-2.5">
        {user && (
          <div className="px-3">
            <p className="truncate text-sm font-semibold text-text-primary">
              {user.displayName}
            </p>
            <p className="truncate text-xs text-text-secondary">Quản trị viên</p>
          </div>
        )}
        <form action={logoutAction}>
          <Button
            type="submit"
            variant="ghost"
            size="md"
            className="w-full justify-start text-text-secondary hover:bg-error/10 hover:text-error"
          >
            <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Đăng xuất</span>
          </Button>
        </form>
      </div>
    </div>
  );
}

export interface AdminShellProps {
  user?: AuthenticatedContext | null;
  children: React.ReactNode;
}

export function AdminShell({ user, children }: AdminShellProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-primary"
      >
        Chuyển đến nội dung quản trị
      </a>

      <div className="flex min-h-screen bg-bg text-text-primary">
        <aside
          aria-label="Thanh bên quản trị"
          className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col overflow-y-auto border-r border-border bg-surface lg:flex"
        >
          <div className="flex h-16 items-center border-b border-border px-4">
            <BrandMark href="/admin" subtitle="Quản trị hệ thống" />
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <AdminNavList user={user} />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
            <BrandMark href="/admin" subtitle="Quản trị" />
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Mở menu quản trị"
                >
                  <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0">
                <SheetTitle className="sr-only">Điều hướng quản trị</SheetTitle>
                <SheetDescription className="sr-only">
                  Các phân hệ quản trị UniMate
                </SheetDescription>
                <div className="flex h-16 items-center border-b border-border px-4">
                  <BrandMark href="/admin" subtitle="Quản trị hệ thống" />
                </div>
                <div className="flex-1 overflow-y-auto p-3">
                  <AdminNavList user={user} onNavigate={() => setOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>
          </header>

          <main
            id="admin-main-content"
            className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
