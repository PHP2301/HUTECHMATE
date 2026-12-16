"use client";

import * as React from "react";
import { Select as RadixSelect } from "radix-ui";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export const Select = RadixSelect.Root;
export const SelectGroup = RadixSelect.Group;
export const SelectValue = RadixSelect.Value;

export interface SelectTriggerProps
  extends React.ComponentPropsWithoutRef<typeof RadixSelect.Trigger> {
  error?: boolean;
}

export const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof RadixSelect.Trigger>,
  SelectTriggerProps
>(({ className, children, error = false, ...props }, ref) => (
  <RadixSelect.Trigger
    ref={ref}
    aria-invalid={error || undefined}
    className={cn(
      "flex min-h-[44px] sm:min-h-[40px] w-full items-center justify-between gap-2 rounded-lg border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary transition-colors duration-150 cursor-pointer",
      "disabled:cursor-not-allowed disabled:bg-bg disabled:text-text-secondary",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
      "data-[placeholder]:text-text-secondary",
      error
        ? "border-[#DC2626] focus-visible:outline-[#DC2626]"
        : "border-border hover:border-border-strong",
      className,
    )}
    {...props}
  >
    {children}
    <RadixSelect.Icon asChild>
      <ChevronDown
        className="h-4 w-4 shrink-0 text-text-secondary"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </RadixSelect.Icon>
  </RadixSelect.Trigger>
));
SelectTrigger.displayName = "SelectTrigger";

export const SelectContent = React.forwardRef<
  React.ComponentRef<typeof RadixSelect.Content>,
  React.ComponentPropsWithoutRef<typeof RadixSelect.Content>
>(({ className, children, position = "popper", ...props }, ref) => (
  <RadixSelect.Portal>
    <RadixSelect.Content
      ref={ref}
      position={position}
      className={cn(
        "relative z-50 max-h-80 min-w-[8rem] overflow-hidden rounded-xl border border-border bg-surface text-text-primary shadow-md motion-safe:scale-in",
        position === "popper" && "translate-y-1",
        className,
      )}
      {...props}
    >
      <RadixSelect.ScrollUpButton className="flex cursor-default items-center justify-center py-1 text-text-secondary">
        <ChevronUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </RadixSelect.ScrollUpButton>
      <RadixSelect.Viewport
        className={cn(
          "p-1",
          position === "popper" &&
            "w-full min-w-[var(--radix-select-trigger-width)]",
        )}
      >
        {children}
      </RadixSelect.Viewport>
      <RadixSelect.ScrollDownButton className="flex cursor-default items-center justify-center py-1 text-text-secondary">
        <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </RadixSelect.ScrollDownButton>
    </RadixSelect.Content>
  </RadixSelect.Portal>
));
SelectContent.displayName = "SelectContent";

export const SelectLabel = React.forwardRef<
  React.ComponentRef<typeof RadixSelect.Label>,
  React.ComponentPropsWithoutRef<typeof RadixSelect.Label>
>(({ className, ...props }, ref) => (
  <RadixSelect.Label
    ref={ref}
    className={cn("px-2.5 py-1.5 text-xs font-semibold text-text-secondary", className)}
    {...props}
  />
));
SelectLabel.displayName = "SelectLabel";

export const SelectItem = React.forwardRef<
  React.ComponentRef<typeof RadixSelect.Item>,
  React.ComponentPropsWithoutRef<typeof RadixSelect.Item>
>(({ className, children, ...props }, ref) => (
  <RadixSelect.Item
    ref={ref}
    className={cn(
      "relative flex min-h-[44px] sm:min-h-[38px] w-full cursor-pointer select-none items-center rounded-lg py-1.5 pl-8 pr-3 text-sm text-text-primary outline-none transition-colors",
      "focus:bg-primary-container focus:text-primary-hover data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className,
    )}
    {...props}
  >
    <span className="absolute left-2.5 flex h-4 w-4 items-center justify-center">
      <RadixSelect.ItemIndicator>
        <Check className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
      </RadixSelect.ItemIndicator>
    </span>
    <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
  </RadixSelect.Item>
));
SelectItem.displayName = "SelectItem";

export const SelectSeparator = React.forwardRef<
  React.ComponentRef<typeof RadixSelect.Separator>,
  React.ComponentPropsWithoutRef<typeof RadixSelect.Separator>
>(({ className, ...props }, ref) => (
  <RadixSelect.Separator
    ref={ref}
    className={cn("-mx-1 my-1 h-px bg-border", className)}
    {...props}
  />
));
SelectSeparator.displayName = "SelectSeparator";

export interface NativeSelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export const NativeSelect = React.forwardRef<HTMLSelectElement, NativeSelectProps>(
  ({ className, error = false, children, ...props }, ref) => (
    <div className="relative">
      <select
        ref={ref}
        aria-invalid={error || undefined}
        className={cn(
          "flex min-h-[44px] sm:min-h-[40px] w-full appearance-none rounded-lg border bg-surface py-2 pl-3 pr-9 text-sm text-text-primary transition-colors duration-150 cursor-pointer",
          "disabled:cursor-not-allowed disabled:bg-bg disabled:text-text-secondary",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          error
            ? "border-[#DC2626] focus-visible:outline-[#DC2626]"
            : "border-border hover:border-border-strong",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </div>
  ),
);
NativeSelect.displayName = "NativeSelect";
