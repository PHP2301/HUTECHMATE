import * as React from "react";
import { cn } from "@/lib/utils/cn";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", error = false, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        aria-invalid={error || undefined}
        className={cn(
          "flex min-h-[44px] sm:min-h-[40px] w-full rounded-lg border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary transition-colors duration-150",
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

Input.displayName = "Input";
