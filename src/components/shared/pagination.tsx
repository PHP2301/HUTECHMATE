"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";

export interface PaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange?: (page: number) => void;
  createHref?: (page: number) => string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function Pagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
  createHref,
  disabled = false,
  ariaLabel = "Phân trang",
  className,
}: PaginationProps) {
  const safePageSize = pageSize > 0 ? pageSize : 10;
  const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);

  if (totalPages <= 1) {
    return null;
  }

  const prevPage = currentPage - 1;
  const nextPage = currentPage + 1;
  const hasPrev = currentPage > 1;
  const hasNext = currentPage < totalPages;
  const showPicker = onPageChange && totalPages <= 100;

  function navigate(target: number) {
    if (!onPageChange) return undefined;
    return (event: { preventDefault: () => void }) => {
      event.preventDefault();
      onPageChange(target);
    };
  }

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 pt-2",
        className,
      )}
    >
      {showPicker ? (
        <NativeSelect
          aria-label="Chọn trang"
          value={currentPage}
          disabled={disabled}
          className="tabular-nums sm:min-h-9"
          onChange={(event) => onPageChange(Number(event.target.value))}
        >
          {Array.from({ length: totalPages }, (_, i) => (
            <option key={i + 1} value={i + 1}>Trang {i + 1} / {totalPages}</option>
          ))}
        </NativeSelect>
      ) : (
        <p className="text-xs text-text-secondary">
          Trang <span className="font-medium text-text-primary">{currentPage}</span> /{" "}
          <span className="font-medium text-text-primary">{totalPages}</span>{" "}
          ({totalCount} kết quả)
        </p>
      )}

      <div className={cn("flex items-center gap-2", showPicker && "max-sm:[&_svg]:hidden")}>
        {hasPrev && createHref && !disabled ? (
          <Button asChild variant="outline" size="sm">
            <Link scroll={false} onNavigate={navigate(prevPage)} href={createHref(prevPage)} aria-label="Trang trước">
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Trước</span>
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !hasPrev}
            onClick={() => hasPrev && onPageChange?.(prevPage)}
            aria-label="Trang trước"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Trước</span>
          </Button>
        )}

        {hasNext && createHref && !disabled ? (
          <Button asChild variant="outline" size="sm">
            <Link scroll={false} onNavigate={navigate(nextPage)} href={createHref(nextPage)} aria-label="Trang sau">
              <span>Sau</span>
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !hasNext}
            onClick={() => hasNext && onPageChange?.(nextPage)}
            aria-label="Trang sau"
          >
            <span>Sau</span>
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        )}
      </div>
    </nav>
  );
}
