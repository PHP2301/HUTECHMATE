"use client";

import * as React from "react";
import { Progress as RadixProgress } from "radix-ui";
import { cn } from "@/lib/utils/cn";

export interface ProgressProps
  extends React.ComponentPropsWithoutRef<typeof RadixProgress.Root> {
  value?: number;
  max?: number;
  variant?: "primary" | "success" | "warning";
}

const indicatorVariantClasses: Record<NonNullable<ProgressProps["variant"]>, string> = {
  primary: "bg-primary",
  success: "bg-[#15803D]",
  warning: "bg-[#B45309]",
};

export const Progress = React.forwardRef<
  React.ComponentRef<typeof RadixProgress.Root>,
  ProgressProps
>(({ className, value = 0, max = 100, variant = "primary", ...props }, ref) => {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percentage = Math.round((clamped / safeMax) * 100);

  return (
    <RadixProgress.Root
      ref={ref}
      value={clamped}
      max={safeMax}
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-primary-container",
        className,
      )}
      {...props}
    >
      <RadixProgress.Indicator
        className={cn(
          "h-full rounded-full transition-[width] duration-300 ease-out",
          indicatorVariantClasses[variant],
        )}
        style={{ width: `${percentage}%` }}
      />
    </RadixProgress.Root>
  );
});

Progress.displayName = "Progress";
