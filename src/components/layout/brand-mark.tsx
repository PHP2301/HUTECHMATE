import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export interface BrandMarkProps {
  href?: string;
  compact?: boolean;
  subtitle?: string;
  className?: string;
}

export function BrandMark({
  href = "/",
  compact = false,
  subtitle,
  className,
}: BrandMarkProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="9" height="9" rx="2.5" fill="#BE185D" />
        <rect x="13" y="2" width="9" height="9" rx="2.5" fill="#1F1219" />
        <rect x="2" y="13" width="9" height="9" rx="2.5" fill="#FCE7F3" />
        <rect x="13" y="13" width="9" height="9" rx="2.5" fill="#DB2777" />
      </svg>
      {!compact && (
        <span className="flex flex-col">
          <span className="text-[16px] font-bold tracking-tight text-text-primary leading-none">
            UniMate
          </span>
          {subtitle && (
            <span className="mt-0.5 text-[11px] font-medium text-text-secondary leading-none">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );

  return (
    <Link
      href={href}
      aria-label="UniMate Trang chủ"
      className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {content}
    </Link>
  );
}
