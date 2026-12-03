"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";

export interface PaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange?: (page: number) => void;
  createHref?: (page: number) => string;
  className?: string;
}

export function Pagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
  createHref,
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

  return (
    <nav
      aria-label="Phân trang"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 pt-2",
        className,
      )}
    >
      <p className="text-xs text-[#64748B]">
        Trang <span className="font-medium text-[#0F172A]">{currentPage}</span> /{" "}
        <span className="font-medium text-[#0F172A]">{totalPages}</span>{" "}
        ({totalCount} kết quả)
      </p>

      <div className="flex items-center gap-2">
        {hasPrev && createHref ? (
          <Button asChild variant="outline" size="sm">
            <Link href={createHref(prevPage)} aria-label="Trang trước">
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Trước</span>
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!hasPrev}
            onClick={() => hasPrev && onPageChange?.(prevPage)}
            aria-label="Trang trước"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Trước</span>
          </Button>
        )}

        {hasNext && createHref ? (
          <Button asChild variant="outline" size="sm">
            <Link href={createHref(nextPage)} aria-label="Trang sau">
              <span>Sau</span>
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!hasNext}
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
