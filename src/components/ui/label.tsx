"use client";

import * as React from "react";
import { Label as RadixLabel } from "radix-ui";
import { cn } from "@/lib/utils/cn";

export interface LabelProps
  extends React.ComponentPropsWithoutRef<typeof RadixLabel.Root> {
  required?: boolean;
}

export const Label = React.forwardRef<
  React.ComponentRef<typeof RadixLabel.Root>,
  LabelProps
>(({ className, required, children, ...props }, ref) => (
  <RadixLabel.Root
    ref={ref}
    className={cn(
      "inline-flex items-center gap-1 text-sm font-medium leading-none text-text-primary peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
      className,
    )}
    {...props}
  >
    {children}
    {required && (
      <span className="text-[#DC2626]" aria-hidden="true">
        *
      </span>
    )}
  </RadixLabel.Root>
));

Label.displayName = "Label";
