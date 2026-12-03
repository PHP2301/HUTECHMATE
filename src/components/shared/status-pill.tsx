import * as React from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";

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

interface StatusConfig {
  label: string;
  variant: NonNullable<BadgeProps["variant"]>;
}

const STATUS_MAP: Record<KnownStatus, StatusConfig> = {
  pending: { label: "Chờ duyệt", variant: "warning" },
  approved: { label: "Đã duyệt", variant: "success" },
  rejected: { label: "Từ chối", variant: "error" },
  hidden: { label: "Đã ẩn", variant: "secondary" },
  recruiting: { label: "Đang tuyển", variant: "primary" },
  target_reached: { label: "Đã đạt sĩ số đề xuất", variant: "success" },
  full: { label: "Đã đủ thành viên", variant: "secondary" },
  closed: { label: "Đã đóng", variant: "secondary" },
  cancelled: { label: "Đã hủy", variant: "error" },
  accepted: { label: "Đã chấp nhận", variant: "success" },
  withdrawn: { label: "Đã rút", variant: "secondary" },
  reviewing: { label: "Đang xem xét", variant: "warning" },
  resolved: { label: "Đã xử lý", variant: "success" },
  dismissed: { label: "Bỏ qua", variant: "secondary" },
  accelerate: { label: "Học vượt", variant: "primary" },
  retake: { label: "Học lại", variant: "warning" },
  improve: { label: "Học cải thiện", variant: "default" },
  specialized: { label: "Đồ án chuyên ngành", variant: "primary" },
  graduation: { label: "Đồ án tốt nghiệp", variant: "default" },
  seeking_group: { label: "Tìm nhóm", variant: "primary" },
  recruiting_members: { label: "Tuyển thành viên", variant: "success" },
};

export interface StatusPillProps {
  status?: KnownStatus | string;
  label?: string;
  variant?: BadgeProps["variant"];
  className?: string;
}

export function StatusPill({
  status,
  label,
  variant,
  className,
}: StatusPillProps) {
  const mapped =
    status && status in STATUS_MAP
      ? STATUS_MAP[status as KnownStatus]
      : undefined;

  return (
    <Badge
      variant={variant ?? mapped?.variant ?? "default"}
      className={className}
    >
      {label ?? mapped?.label ?? status ?? "Không xác định"}
    </Badge>
  );
}
