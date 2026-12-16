import Image from "next/image";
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
      <Image
        src="/icon.svg"
        width={28}
        height={28}
        alt=""
        loading="eager"
        unoptimized
        className="shrink-0"
      />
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
