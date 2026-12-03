"use client";

import * as React from "react";
import { Separator as RadixSeparator } from "radix-ui";
import { cn } from "@/lib/utils/cn";

export type SeparatorProps = React.ComponentPropsWithoutRef<typeof RadixSeparator.Root>;

export const Separator = React.forwardRef<
  React.ComponentRef<typeof RadixSeparator.Root>,
  SeparatorProps
>(({ className, orientation = "horizontal", decorative = true, ...props }, ref) => (
  <RadixSeparator.Root
    ref={ref}
    decorative={decorative}
    orientation={orientation}
    className={cn(
      "shrink-0 bg-[#E2E8F0]",
      orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
      className,
    )}
    {...props}
  />
));

Separator.displayName = "Separator";
