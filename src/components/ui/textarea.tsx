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
          "flex min-h-[96px] w-full rounded-lg border bg-surface px-3 py-2.5 text-sm text-text-primary placeholder:text-text-secondary transition-colors duration-150",
          "disabled:cursor-not-allowed disabled:bg-bg disabled:text-text-secondary",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          error
            ? "border-[#DC2626] focus-visible:outline-[#DC2626]"
            : "border-border hover:border-border-strong",
          className,
        )}
        {...props}
      />
    );
  },
);

Textarea.displayName = "Textarea";
