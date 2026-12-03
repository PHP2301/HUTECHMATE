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
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#2563EB" />
        <rect x="7" y="8" width="6" height="12" rx="2" fill="#FFFFFF" />
        <rect x="15" y="8" width="6" height="7" rx="2" fill="#FFFFFF" />
        <rect x="15" y="17" width="6" height="3" rx="1.5" fill="#93C5FD" />
      </svg>
      {!compact && (
        <span className="flex flex-col">
          <span className="text-base font-bold tracking-tight text-[#0F172A] leading-none">
            UniMate
          </span>
          {subtitle && (
            <span className="mt-0.5 text-[11px] font-medium text-[#64748B] leading-none">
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
      className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
    >
      {content}
    </Link>
  );
}
