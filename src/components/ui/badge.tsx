import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#F3DCE6] bg-[#FDF2F8] text-[#1F1219]",
        primary: "border-[#F3DCE6] bg-[#FCE7F3] text-[#9D174D]",
        secondary: "border-[#F3DCE6] bg-[#FFFFFF] text-[#6B5B65]",
        success: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
        warning: "border-[#FED7AA] bg-[#FFEDD5] text-[#9A3412]",
        error: "border-[#FCA5A5] bg-[#FFEDEA] text-[#DC2626]",
        outline: "border-[#E5C7D5] bg-transparent text-[#1F1219]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
