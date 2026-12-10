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
          "flex min-h-[44px] sm:min-h-[40px] w-full rounded-lg border bg-[#FFFFFF] px-3 py-2 text-sm text-[#1F1219] placeholder:text-[#6B5B65] transition-colors duration-150",
          "disabled:cursor-not-allowed disabled:bg-[#FDF8FA] disabled:text-[#6B5B65]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]",
          error
            ? "border-[#DC2626] focus-visible:outline-[#DC2626]"
            : "border-[#F3DCE6] hover:border-[#E5C7D5]",
          className,
        )}
        {...props}
      />
    );
  },
);

Input.displayName = "Input";
