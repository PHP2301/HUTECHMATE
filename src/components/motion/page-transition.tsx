"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

export function PageTransition({ children, className }: PageTransitionProps) {
  return (
    <div className={cn("motion-safe:fade-up", className)}>
      {children}
    </div>
  );
}
