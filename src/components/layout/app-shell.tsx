"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, MessageSquare } from "lucide-react";
import type { AuthenticatedContext } from "@/types/domain";
import { AppSidebar, MobileSidebarDrawer } from "./app-sidebar";
import { BrandMark } from "./brand-mark";
import { usePathname } from "next/navigation";
import { CircleHelp } from "lucide-react";
import { sectionTitle } from "./app-sidebar";

export interface AppShellProps {
  user: AuthenticatedContext | null;
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-primary"
      >
        Chuyển đến nội dung chính
      </a>

      <div className="flex min-h-screen bg-bg text-text-primary">
        <AppSidebar
          user={user}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-bg/95 px-4 backdrop-blur lg:px-7">
            <div className="lg:hidden">
              <BrandMark href={user ? "/dashboard" : "/"} />
            </div>
            <span className="hidden text-lg font-semibold tracking-tight lg:block">
              {sectionTitle(pathname)}
            </span>
            <div className="flex items-center gap-1">
              <Link
                href="/help"
                aria-label="Hướng dẫn"
                className="grid size-11 place-items-center text-text-secondary hover:text-primary"
              >
                <CircleHelp className="size-5" />
              </Link>
              {user ? (
                <>
                  <Link
                    href="/messages"
                    aria-label="Tin nhắn"
                    className="grid size-11 place-items-center text-text-secondary hover:text-primary"
                  >
                    <MessageSquare className="size-5" />
                  </Link>
                  <Link
                    href="/notifications"
                    aria-label="Thông báo"
                    className="grid size-11 place-items-center text-text-secondary hover:text-primary"
                  >
                    <Bell className="size-5" />
                  </Link>
                </>
              ) : (
                <Link className="text-sm font-medium text-primary lg:hidden" href="/login">
                  Đăng nhập
                </Link>
              )}
              <div className="lg:hidden">
                <MobileSidebarDrawer user={user} />
              </div>
            </div>
          </header>

          <main
            id="main-content"
            className="mx-auto w-full max-w-[1300px] flex-1 px-4 py-6 sm:px-6 lg:px-7 lg:py-6"
          >
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
