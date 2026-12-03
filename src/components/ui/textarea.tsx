import * as React from "react";
import { cn } from "@/lib/utils/cn";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error = false, rows = 4, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={error || undefined}
        className={cn(
          "flex min-h-[96px] w-full rounded-lg border bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] transition-colors duration-150",
          "disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#64748B]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
          error
            ? "border-[#DC2626] focus-visible:outline-[#DC2626]"
            : "border-[#E2E8F0] hover:border-[#CBD5E1]",
          className,
        )}
        {...props}
      />
    );
  },
);

Textarea.displayName = "Textarea";
