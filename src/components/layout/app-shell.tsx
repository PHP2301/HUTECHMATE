"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, MessageSquare } from "lucide-react";
import type { AuthenticatedContext } from "@/types/domain";
import { AppSidebar, MobileSidebarDrawer } from "./app-sidebar";
import { BrandMark } from "./brand-mark";
import { PublicHeader } from "./public-header";

export interface AppShellProps {
  user: AuthenticatedContext | null;
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-primary"
      >
        Chuyển đến nội dung chính
      </a>

      {user ? (
        <div className="flex min-h-screen bg-bg text-text-primary">
          <AppSidebar
            user={user}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((prev) => !prev)}
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
              <BrandMark href="/dashboard" />
              <div className="flex items-center gap-1">
                <Link href="/messages" aria-label="Tin nhắn" className="grid size-11 place-items-center text-text-secondary hover:text-primary"><MessageSquare className="size-5" /></Link>
                <Link href="/notifications" aria-label="Thông báo" className="grid size-11 place-items-center text-text-secondary hover:text-primary"><Bell className="size-5" /></Link>
                <MobileSidebarDrawer user={user} />
              </div>
            </header>

            <main
              id="main-content"
              className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
            >
              {children}
            </main>
          </div>
        </div>
      ) : (
        <div className="flex min-h-screen flex-col bg-bg text-text-primary">
          <PublicHeader isAuthenticated={false} />
          <main
            id="main-content"
            className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            {children}
          </main>
        </div>
      )}
    </>
  );
}
