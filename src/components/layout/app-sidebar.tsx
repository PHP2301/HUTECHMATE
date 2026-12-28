"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingBag,
  Bell,
  CircleHelp,
  BookOpen,
  CalendarDays,
  LibraryBig,
  Radio,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  User,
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

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/recruitment", label: "Bảng tin", icon: Radio },
  { href: "/courses", label: "Học vượt", icon: BookOpen },
  { href: "/projects", label: "Đồ án", icon: FolderKanban },
  { href: "/my-groups", label: "Nhóm của tôi", icon: Users },
  { href: "/resources", label: "Tài liệu", icon: LibraryBig },
  { href: "/market", label: "Chợ sinh viên", icon: ShoppingBag },
  { href: "/events", label: "Sự kiện", icon: CalendarDays },
  { href: "/messages", label: "Tin nhắn", icon: MessageSquare },
  { href: "/profile", label: "Hồ sơ", icon: User },
];

const SECONDARY_NAV_ITEMS: NavItem[] = [
  { href: "/help", label: "Trợ giúp", icon: CircleHelp },
  { href: "/notifications", label: "Thông báo", icon: Bell },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];

export function sectionTitle(pathname: string) {
  return [...PRIMARY_NAV_ITEMS, ...SECONDARY_NAV_ITEMS].find(item=>isNavActive(pathname,item.href))?.label ?? (pathname.startsWith("/study-groups") ? "Học vượt" : "UniMate");
}

function isNavActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface SidebarNavContentProps {
  user: AuthenticatedContext | null;
  collapsed?: boolean;
  onNavigate?: () => void;
}

function SidebarNavContent({
  user,
  collapsed = false,
  onNavigate,
}: SidebarNavContentProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-5">
        <nav aria-label="Điều hướng chính" className="space-y-1">
          {PRIMARY_NAV_ITEMS.filter(item => user || ["/recruitment","/projects","/courses","/resources","/events"].includes(item.href)).map((item) => {
            const Icon = item.icon;
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[44px] sm:min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-2",
                  active
                    ? "bg-surface-subtle font-semibold text-primary"
                    : "text-text-primary hover:bg-surface-subtle",
                )}
              >
                <Icon
                  className={cn(
                    "h-[18px] w-[18px] shrink-0",
                    active ? "text-primary" : "text-text-secondary",
                  )}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border pt-4">
          {!collapsed && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Tiện ích
            </p>
          )}
          <nav aria-label="Điều hướng bổ sung" className="space-y-1">
            {SECONDARY_NAV_ITEMS.filter(item=>user || item.href === "/help").map((item) => {
              const Icon = item.icon;
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[44px] sm:min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                    collapsed && "justify-center px-2",
                    active
                      ? "bg-surface-subtle font-medium text-primary"
                      : "text-text-secondary hover:bg-surface-subtle hover:text-text-primary",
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
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}

            {user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={onNavigate}
                title={collapsed ? "Quản trị" : undefined}
                aria-current={isNavActive(pathname, "/admin") ? "page" : undefined}
                className={cn(
                  "flex min-h-[44px] sm:min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-2",
                  isNavActive(pathname, "/admin")
                    ? "bg-primary-container text-primary"
                    : "text-text-primary hover:bg-surface-subtle",
                )}
              >
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-primary"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">Quản trị</span>}
              </Link>
            )}
          </nav>
        </div>
      </div>

      <div className="border-t border-border pt-4">
        {user ? (
          <div className="space-y-2.5">
            {!collapsed && (
              <div className="flex items-center gap-2.5 px-2">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-xs font-semibold text-primary-hover"
                >
                  {(user.displayName || user.email || "U")
                    .trim()
                    .split(/\s+/)
                    .slice(-2)
                    .map((p) => p[0]?.toUpperCase() ?? "")
                    .join("")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-text-primary">
                    {user.displayName}
                  </p>
                  <p className="truncate text-xs text-text-secondary">{user.email}</p>
                </div>
              </div>
            )}
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="md"
                title={collapsed ? "Đăng xuất" : undefined}
                className={cn(
                  "w-full justify-start text-text-secondary hover:text-error hover:bg-error/10",
                  collapsed && "justify-center px-2",
                )}
              >
                <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {!collapsed && <span>Đăng xuất</span>}
              </Button>
            </form>
          </div>
        ) : (
          <div className={cn("flex flex-col gap-2", collapsed && "items-center")}>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link href="/login" onClick={onNavigate}>
                {collapsed ? "Vào" : "Đăng nhập"}
              </Link>
            </Button>
            {!collapsed && (
              <Button asChild size="sm" className="w-full">
                <Link href="/register" onClick={onNavigate}>
                  Đăng ký
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export interface AppSidebarProps {
  user: AuthenticatedContext | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function AppSidebar({
  user,
  collapsed,
  onToggleCollapse,
}: AppSidebarProps) {
  return (
    <aside
      aria-label="Thanh bên ứng dụng"
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col overflow-y-auto border-r border-border bg-bg motion-safe:transition-[width] motion-safe:duration-200 lg:flex",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <div
        className={cn(
          "flex h-16 items-center border-b border-border px-4",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        <BrandMark compact={collapsed} />
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Thu gọn thanh bên"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="flex justify-center border-b border-border py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Mở rộng thanh bên"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3">
        <SidebarNavContent user={user} collapsed={collapsed} />
      </div>
    </aside>
  );
}

export interface MobileSidebarDrawerProps {
  user: AuthenticatedContext | null;
}

export function MobileSidebarDrawer({ user }: MobileSidebarDrawerProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="Mở menu điều hướng"
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="p-0">
        <SheetTitle className="sr-only">Điều hướng UniMate</SheetTitle>
        <SheetDescription className="sr-only">
          Danh sách các phân hệ chức năng của UniMate
        </SheetDescription>
        <div className="flex h-16 items-center border-b border-border px-4">
          <BrandMark />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <SidebarNavContent
            user={user}
            onNavigate={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
