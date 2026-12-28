"use client";

import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors duration-150 select-none cursor-pointer disabled:pointer-events-none disabled:opacity-50 motion-safe:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-on-primary hover:bg-primary-hover",
        secondary:
          "bg-surface-subtle text-text-primary hover:bg-primary-container border border-border",
        outline:
          "border border-border bg-surface text-text-primary hover:bg-surface-subtle hover:border-border-strong",
        ghost:
          "bg-transparent text-text-primary hover:bg-surface-subtle",
        destructive:
          "bg-[#DC2626] text-white hover:bg-[#B91C1C]",
      },
      size: {
        sm: "min-h-[44px] sm:min-h-[36px] px-3 text-sm",
        md: "min-h-[44px] sm:min-h-[40px] px-4 text-sm",
        lg: "min-h-[44px] px-5 text-base",
        icon: "min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    if (asChild) {
      return (
        <Slot.Root
          ref={ref}
          className={cn(buttonVariants({ variant, size }), className)}
          {...props}
        >
          {children}
        </Slot.Root>
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading && (
          <Loader2
            className="h-4 w-4 shrink-0 motion-safe:animate-spin"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";
