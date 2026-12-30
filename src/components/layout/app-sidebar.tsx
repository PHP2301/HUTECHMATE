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
import type { Locale } from "@/lib/preferences/constants";
import { usePreferences } from "@/lib/preferences/context";
import { getMessages } from "@/lib/preferences/dictionary";
import { logoutAction } from "@/features/auth/actions";
import { cn } from "@/lib/utils/cn";
import { PreferenceControls } from "@/components/shared/preference-controls";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { BrandMark } from "./brand-mark";

type NavKey =
  | "dashboard"
  | "recruitment"
  | "courses"
  | "projects"
  | "myGroups"
  | "resources"
  | "market"
  | "events"
  | "messages"
  | "profile"
  | "help"
  | "notifications"
  | "settings";

interface NavItem {
  href: string;
  key: NavKey;
  icon: LucideIcon;
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", key: "dashboard", icon: LayoutDashboard },
  { href: "/recruitment", key: "recruitment", icon: Radio },
  { href: "/courses", key: "courses", icon: BookOpen },
  { href: "/projects", key: "projects", icon: FolderKanban },
  { href: "/my-groups", key: "myGroups", icon: Users },
  { href: "/resources", key: "resources", icon: LibraryBig },
  { href: "/market", key: "market", icon: ShoppingBag },
  { href: "/events", key: "events", icon: CalendarDays },
  { href: "/messages", key: "messages", icon: MessageSquare },
  { href: "/profile", key: "profile", icon: User },
];

const SECONDARY_NAV_ITEMS: NavItem[] = [
  { href: "/help", key: "help", icon: CircleHelp },
  { href: "/notifications", key: "notifications", icon: Bell },
  { href: "/settings", key: "settings", icon: Settings },
];

export function sectionTitle(pathname: string, locale: Locale = "vi") {
  const t = getMessages(locale);
  const found = [...PRIMARY_NAV_ITEMS, ...SECONDARY_NAV_ITEMS].find((item) =>
    isNavActive(pathname, item.href),
  );
  if (found) return t.nav[found.key];
  return pathname.startsWith("/study-groups") ? t.nav.courses : "UniMate";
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
  showPreferences?: boolean;
  onNavigate?: () => void;
}

function SidebarNavContent({
  user,
  collapsed = false,
  showPreferences = false,
  onNavigate,
}: SidebarNavContentProps) {
  const pathname = usePathname();
  const { locale } = usePreferences();
  const t = getMessages(locale);

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-5">
        {showPreferences && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle/60 px-3 py-2">
            <span className="text-xs font-semibold text-text-secondary">
              {t.settings.themeLabel} / {t.settings.languageLabel}
            </span>
            <PreferenceControls compact />
          </div>
        )}

        <nav aria-label="Điều hướng chính" className="space-y-1">
          {PRIMARY_NAV_ITEMS.filter(
            (item) =>
              user || ["/recruitment", "/projects", "/courses", "/resources", "/events"].includes(item.href),
          ).map((item) => {
            const Icon = item.icon;
            const label = t.nav[item.key];
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                title={collapsed ? label : undefined}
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
                {!collapsed && <span className="truncate">{label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border pt-4">
          {!collapsed && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              {t.common.utilities}
            </p>
          )}
          <nav aria-label="Điều hướng bổ sung" className="space-y-1">
            {SECONDARY_NAV_ITEMS.filter((item) => user || item.href === "/help").map((item) => {
              const Icon = item.icon;
              const label = t.nav[item.key];
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? label : undefined}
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
                  {!collapsed && <span className="truncate">{label}</span>}
                </Link>
              );
            })}

            {user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={onNavigate}
                title={collapsed ? t.nav.admin : undefined}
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
                {!collapsed && <span className="truncate">{t.nav.admin}</span>}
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
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-xs font-semibold text-on-primary-container"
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
                title={collapsed ? t.common.signOut : undefined}
                className={cn(
                  "w-full justify-start text-text-secondary hover:text-error hover:bg-error/10",
                  collapsed && "justify-center px-2",
                )}
              >
                <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {!collapsed && <span>{t.common.signOut}</span>}
              </Button>
            </form>
          </div>
        ) : (
          <div className={cn("flex flex-col gap-2", collapsed && "items-center")}>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link href="/login" onClick={onNavigate}>
                {collapsed ? "→" : t.common.signIn}
              </Link>
            </Button>
            {!collapsed && (
              <Button asChild size="sm" className="w-full">
                <Link href="/register" onClick={onNavigate}>
                  {t.common.signUp}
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
  const { locale } = usePreferences();
  const t = getMessages(locale);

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
            aria-label={t.common.collapseSidebar}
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
            aria-label={t.common.expandSidebar}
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
  const { locale } = usePreferences();
  const t = getMessages(locale);
  const [open, setOpen] = React.useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" aria-label={t.common.openNav}>
          <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="p-0">
        <SheetTitle className="sr-only">UniMate</SheetTitle>
        <SheetDescription className="sr-only">{t.common.openNav}</SheetDescription>
        <div className="flex h-16 items-center border-b border-border px-4">
          <BrandMark />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <SidebarNavContent
            user={user}
            showPreferences
            onNavigate={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
