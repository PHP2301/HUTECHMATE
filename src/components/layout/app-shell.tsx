"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CircleHelp, MessageSquare } from "lucide-react";
import type { AuthenticatedContext } from "@/types/domain";
import { usePreferences } from "@/lib/preferences/context";
import { getMessages } from "@/lib/preferences/dictionary";
import { PreferenceControls } from "@/components/shared/preference-controls";
import { AppSidebar, MobileSidebarDrawer, sectionTitle } from "./app-sidebar";
import { BrandMark } from "./brand-mark";

export interface AppShellProps {
  user: AuthenticatedContext | null;
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const { locale } = usePreferences();
  const t = getMessages(locale);
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-primary"
      >
        {t.common.skipToMain}
      </a>

      <div className="flex min-h-screen bg-bg text-text-primary">
        <AppSidebar
          user={user}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-border bg-bg/95 px-3 backdrop-blur sm:px-4 lg:px-7">
            <div className="lg:hidden">
              <BrandMark className="max-[410px]:[&>span]:hidden" />
            </div>
            <span className="hidden text-lg font-bold tracking-tight lg:block">
              {sectionTitle(pathname, locale)}
            </span>
            <div className="flex items-center min-[360px]:gap-1 sm:gap-2">
              <PreferenceControls compact />
              <Link
                href="/help"
                aria-label={t.common.help}
                className="hidden size-11 place-items-center text-text-secondary hover:text-primary sm:grid"
              >
                <CircleHelp className="size-5" />
              </Link>
              {user ? (
                <>
                  <Link
                    href="/messages"
                    aria-label={t.common.messages}
                    className="grid size-11 place-items-center text-text-secondary hover:text-primary"
                  >
                    <MessageSquare className="size-5" />
                  </Link>
                  <Link
                    href="/notifications"
                    aria-label={t.common.notifications}
                    className="grid size-11 place-items-center text-text-secondary hover:text-primary"
                  >
                    <Bell className="size-5" />
                  </Link>
                </>
              ) : (
                <Link className="text-sm font-medium text-primary lg:hidden" href="/login">
                  {t.common.signIn}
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
