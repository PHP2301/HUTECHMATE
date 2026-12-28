"use client";

import { useState, type ReactNode, type FormEventHandler } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

interface FilterPanelProps {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  pending: boolean;
  active: boolean;
  onReset: () => void;
  children: ReactNode;
}

export function FilterPanel({
  label,
  value,
  placeholder,
  onChange,
  onSubmit,
  onReset,
  pending,
  active,
  children,
}: FilterPanelProps) {
  const [open, setOpen] = useState(false);
  return (
    <form
      onSubmit={(event) => {
        onSubmit(event);
        setOpen(false);
      }}
      className="min-w-0 space-y-3 rounded-xl border border-border bg-surface p-3 lg:flex lg:items-center lg:gap-3 lg:space-y-0"
    >
      <div className="flex items-center justify-between gap-2 lg:min-w-40 lg:flex-1">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
            aria-hidden
          />
          <Input
            type="search"
            value={value}
            maxLength={100}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={label}
            className="pl-9"
          />
        </div>
        <Button
          variant={open ? "primary" : "outline"}
          size="icon"
          aria-label="Bộ lọc"
          aria-expanded={open}
          className="lg:hidden"
          onClick={() => setOpen(!open)}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
        </Button>
      </div>
      <div
        className={cn(
          "gap-3 sm:grid-cols-2 lg:flex lg:flex-[3] lg:items-center lg:gap-2 lg:[&>div]:min-w-0 lg:[&>div]:flex-1 lg:[&_label]:max-w-24",
          open ? "grid" : "hidden",
        )}
      >
        {children}
        <Button type="submit" loading={pending}>
          Lọc
        </Button>
      </div>
      {active && (
        <button
          type="button"
          onClick={onReset}
          className="min-h-9 w-full lg:w-auto cursor-pointer text-sm font-medium text-primary hover:underline"
        >
          Xóa bộ lọc
        </button>
      )}
    </form>
  );
}
