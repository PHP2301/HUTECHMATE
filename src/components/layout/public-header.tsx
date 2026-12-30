"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { usePreferences } from "@/lib/preferences/context";
import { getMessages } from "@/lib/preferences/dictionary";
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

const PUBLIC_NAV_ITEMS = [
  { href: "/courses", key: "courses" },
  { href: "/projects", key: "projects" },
  { href: "/recruitment", key: "recruitment" },
  { href: "/resources", key: "resources" },
  { href: "/events", key: "events" },
] as const;

export interface PublicHeaderProps {
  isAuthenticated?: boolean;
  className?: string;
}

export function PublicHeader({
  isAuthenticated = false,
  className,
}: PublicHeaderProps) {
  const pathname = usePathname();
  const { locale } = usePreferences();
  const t = getMessages(locale);
  const [open, setOpen] = React.useState(false);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur",
        className,
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1248px] items-center justify-between gap-2 px-3 sm:h-[72px] sm:px-6 lg:px-8">
        <div className="flex items-center gap-10">
          <BrandMark href="/" className="max-[440px]:[&>span]:hidden" />
          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-1 lg:flex"
          >
            {PUBLIC_NAV_ITEMS.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-[38px] items-center rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary-container text-primary"
                      : "text-text-secondary hover:bg-surface-subtle hover:text-text-primary",
                  )}
                >
                  {t.nav[item.key]}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 lg:flex">
          <PreferenceControls compact />
          {isAuthenticated ? (
            <Button asChild size="md">
              <Link href="/dashboard">{t.common.goToDashboard}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="md">
                <Link href="/login">{t.common.signIn}</Link>
              </Button>
              <Button asChild size="md">
                <Link href="/register">{t.common.signUp}</Link>
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <PreferenceControls compact />
          <Link
            href={isAuthenticated ? "/dashboard" : "/login"}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-primary"
          >
            {isAuthenticated ? t.common.dashboard : t.common.signIn}
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label={t.common.openNav}>
                <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="p-5">
              <SheetTitle className="sr-only">UniMate</SheetTitle>
              <SheetDescription className="sr-only">{t.common.openNav}</SheetDescription>
              <div className="mb-4 flex items-center justify-between gap-2">
                <BrandMark href="/" />
                <PreferenceControls compact />
              </div>
              <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
                {PUBLIC_NAV_ITEMS.map((item) => {
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary-container text-primary"
                          : "text-text-primary hover:bg-surface-subtle",
                      )}
                    >
                      {t.nav[item.key]}
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-6 flex flex-col gap-2.5 border-t border-border pt-5">
                {isAuthenticated ? (
                  <Button asChild size="md" className="w-full">
                    <Link href="/dashboard" onClick={() => setOpen(false)}>
                      {t.common.goToDashboard}
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="outline" size="md" className="w-full">
                      <Link href="/login" onClick={() => setOpen(false)}>
                        {t.common.signIn}
                      </Link>
                    </Button>
                    <Button asChild size="md" className="w-full">
                      <Link href="/register" onClick={() => setOpen(false)}>
                        {t.common.signUp}
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
