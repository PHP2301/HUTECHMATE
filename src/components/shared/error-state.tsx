import * as React from "react";
import Link from "next/link";
import { AlertCircle, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryHref?: string;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = "Không thể tải dữ liệu",
  description = "Đã xảy ra sự cố khi xử lý yêu cầu. Vui lòng thử lại sau ít phút.",
  onRetry,
  retryHref,
  retryLabel = "Thử lại",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-6 py-8 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFFFFF] text-[#DC2626] border border-[#FECACA]">
        <AlertCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[#991B1B]">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-[#B91C1C]">
        {description}
      </p>
      {onRetry && (
        <div className="mt-4">
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{retryLabel}</span>
          </Button>
        </div>
      )}
      {!onRetry && retryHref && (
        <div className="mt-4">
          <Button asChild size="sm" variant="outline">
            <Link href={retryHref}>{retryLabel}</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
