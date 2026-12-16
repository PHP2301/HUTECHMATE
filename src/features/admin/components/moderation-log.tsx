import type { ModerationLogItem } from "@/features/admin/queries";
import { formatRelativeTimeVi } from "@/lib/utils/format";

export const TARGET_TYPE_LABELS: Record<string, string> = {
  study_group: "Nhóm học vượt",
  project_group: "Nhóm đồ án",
  recruitment_post: "Bài tuyển thành viên",
  profile: "Hồ sơ người dùng",
  message: "Tin nhắn",
  course: "Học phần",
  skill: "Kỹ năng",
  report: "Báo cáo vi phạm",
};

const ACTIONS: Record<string, string> = {
  approve: "Duyệt", reject: "Từ chối", hide: "Ẩn", restore: "Hiển thị lại",
  suspend: "Tạm khóa", activate: "Mở khóa", resolve_report: "Đã xử lý",
  dismiss_report: "Bác bỏ", requeue_review: "Xem xét", update_policy: "Cập nhật",
};

export function ModerationLog({ items }: { items: ModerationLogItem[] }) {
  return (
    <ol className="divide-y divide-border rounded-xl border border-border">
      {items.map((item) => (
        <li key={item.id} className="grid gap-1.5 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-4">
          <div className="min-w-0 space-y-1 wrap-anywhere">
            <p className="text-sm font-semibold">
              {ACTIONS[item.action] ?? "Thay đổi"} · {TARGET_TYPE_LABELS[item.targetType] ?? "Nội dung"}
            </p>
            {item.reason && <p className="text-sm text-text-secondary">{item.reason}</p>}
          </div>
          <div className="min-w-0 text-xs leading-5 text-text-secondary sm:max-w-56 sm:text-right">
            <span className="wrap-anywhere">{item.actorName}</span>
            <span className="sm:hidden"> · </span>
            <time className="sm:block" dateTime={item.createdAt}>{formatRelativeTimeVi(item.createdAt)}</time>
          </div>
        </li>
      ))}
    </ol>
  );
}
