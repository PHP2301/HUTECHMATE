import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#E2E8F0] bg-[#F1F5F9] text-[#0F172A]",
        primary: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]",
        secondary: "border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B]",
        success: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
        warning: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
        error: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]",
        outline: "border-[#CBD5E1] bg-transparent text-[#0F172A]",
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
