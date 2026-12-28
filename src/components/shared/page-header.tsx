import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  className?: string;
}

export function PageHeader({ title, description, actions, breadcrumbs, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "campus-grid flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-white sm:gap-5 sm:p-6",
        className,
      )}
    >
      <div className="min-w-0 flex-1 basis-52 space-y-1">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav
            aria-label="Đường dẫn trang"
            className="-mt-2 mb-1 flex flex-wrap items-center gap-x-1.5 text-xs text-pink-200 sm:mt-0 sm:mb-2"
          >
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && (
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className="inline-flex min-h-[44px] sm:min-h-0 items-center rounded hover:text-white transition-colors"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium text-zinc-300">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}
        <h1 className="wrap-anywhere text-xl font-semibold tracking-[-.04em] text-balance sm:text-[28px] sm:leading-snug">
          {title}
        </h1>
        {description && <p className="max-w-2xl text-sm leading-relaxed text-zinc-300">{description}</p>}
      </div>
      {actions && (
        <div className="flex max-w-full flex-wrap items-center gap-2 [&_a]:rounded-full [&_button]:rounded-full [&_.bg-transparent]:text-white [&_.bg-transparent:hover]:bg-white/10 max-sm:[&_a]:px-2.5 max-sm:[&_a]:text-xs">
          {actions}
        </div>
      )}
    </header>
  );
}
