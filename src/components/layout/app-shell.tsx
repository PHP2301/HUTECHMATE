"use client";

import * as React from "react";
import type { AuthenticatedContext } from "@/types/domain";
import { ToastProvider } from "@/components/ui/toast";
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
    <ToastProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-[#2563EB] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Chuyển đến nội dung chính
      </a>

      {user ? (
        <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
          <AppSidebar
            user={user}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((prev) => !prev)}
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 lg:hidden">
              <BrandMark href="/dashboard" />
              <MobileSidebarDrawer user={user} />
            </header>

            <main
              id="main-content"
              className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
            >
              {children}
            </main>
          </div>
        </div>
      ) : (
        <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
          <PublicHeader isAuthenticated={false} />
          <main
            id="main-content"
            className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            {children}
          </main>
        </div>
      )}
    </ToastProvider>
  );
}
