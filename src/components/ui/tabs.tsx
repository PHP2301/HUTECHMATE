"use client";

import * as React from "react";
import { Tabs as RadixTabs } from "radix-ui";
import { cn } from "@/lib/utils/cn";

export const Tabs = RadixTabs.Root;

export const TabsList = React.forwardRef<
  React.ComponentRef<typeof RadixTabs.List>,
  React.ComponentPropsWithoutRef<typeof RadixTabs.List>
>(({ className, ...props }, ref) => (
  <RadixTabs.List
    ref={ref}
    className={cn(
      "inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#F3DCE6] bg-[#FDF2F8] p-1 text-[#6B5B65]",
      className,
    )}
    {...props}
  />
));
TabsList.displayName = "TabsList";

export const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof RadixTabs.Trigger>,
  React.ComponentPropsWithoutRef<typeof RadixTabs.Trigger>
>(({ className, ...props }, ref) => (
  <RadixTabs.Trigger
    ref={ref}
    className={cn(
      "inline-flex min-h-[44px] sm:min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-[#6B5B65] transition-[color,background-color] duration-150 cursor-pointer",
      "hover:text-[#1F1219]",
      "data-[state=active]:bg-[#FFFFFF] data-[state=active]:text-[#BE185D] data-[state=active]:font-semibold",
      "disabled:pointer-events-none disabled:opacity-50",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]",
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = "TabsTrigger";

export const TabsContent = React.forwardRef<
  React.ComponentRef<typeof RadixTabs.Content>,
  React.ComponentPropsWithoutRef<typeof RadixTabs.Content>
>(({ className, ...props }, ref) => (
  <RadixTabs.Content
    ref={ref}
    className={cn(
      "mt-4 motion-safe:fade-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]",
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = "TabsContent";
