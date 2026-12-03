import * as React from "react";
import { Check, X } from "lucide-react";
import type { SkillRequirementLevel } from "@/types/database";
import { cn } from "@/lib/utils/cn";

export interface SkillTagProps {
  name: string;
  level?: SkillRequirementLevel;
  matched?: boolean;
  onRemove?: () => void;
  className?: string;
}

export function SkillTag({
  name,
  level,
  matched = false,
  onRemove,
  className,
}: SkillTagProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium",
        matched
          ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
          : level === "required"
            ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]",
        className,
      )}
    >
      {matched && (
        <Check className="h-3 w-3 shrink-0 text-[#15803D]" strokeWidth={2} aria-hidden="true" />
      )}
      <span>{name}</span>
      {level === "required" && !matched && (
        <span className="text-[10px] font-normal text-[#2563EB]">
          (Bắt buộc)
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Xóa kỹ năng ${name}`}
          className="relative ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded hover:bg-[#E2E8F0]/70 cursor-pointer before:absolute before:-inset-3.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2563EB]"
        >
          <X className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </span>
  );
}
