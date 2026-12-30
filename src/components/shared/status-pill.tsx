import * as React from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import type { Locale } from "@/lib/preferences/constants";
import { getMessages } from "@/lib/preferences/dictionary";

export type KnownStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "hidden"
  | "recruiting"
  | "target_reached"
  | "full"
  | "closed"
  | "cancelled"
  | "accepted"
  | "withdrawn"
  | "reviewing"
  | "resolved"
  | "dismissed"
  | "accelerate"
  | "retake"
  | "improve"
  | "specialized"
  | "graduation"
  | "seeking_group"
  | "recruiting_members";

const STATUS_VARIANTS: Record<KnownStatus, NonNullable<BadgeProps["variant"]>> = {
  pending: "warning",
  approved: "success",
  rejected: "error",
  hidden: "secondary",
  recruiting: "primary",
  target_reached: "success",
  full: "secondary",
  closed: "secondary",
  cancelled: "error",
  accepted: "success",
  withdrawn: "secondary",
  reviewing: "warning",
  resolved: "success",
  dismissed: "secondary",
  accelerate: "primary",
  retake: "warning",
  improve: "default",
  specialized: "primary",
  graduation: "default",
  seeking_group: "primary",
  recruiting_members: "success",
};

export interface StatusPillProps {
  status?: KnownStatus | string;
  label?: string;
  variant?: BadgeProps["variant"];
  locale?: Locale;
  className?: string;
}

export function StatusPill({
  status,
  label,
  variant,
  locale = "vi",
  className,
}: StatusPillProps) {
  const t = getMessages(locale);
  const isKnown = Boolean(status && status in STATUS_VARIANTS);
  const resolvedVariant = isKnown ? STATUS_VARIANTS[status as KnownStatus] : undefined;
  const resolvedLabel = isKnown ? t.status[status as KnownStatus] : undefined;

  return (
    <Badge
      variant={variant ?? resolvedVariant ?? "default"}
      className={className}
    >
      {label ?? resolvedLabel ?? status ?? t.common.unknown}
    </Badge>
  );
}
