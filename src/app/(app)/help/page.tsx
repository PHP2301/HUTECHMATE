"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  ChevronDown,
  Files,
  MessagesSquare,
  Search,
  Users,
  UserRound,
} from "lucide-react";
import { matchesVietnameseQuery } from "@/lib/security/vietnamese";
import { Input } from "@/components/ui/input";

const guides = [
  {
    title: "Tìm nhóm đồ án",
    icon: Users,
    href: "/projects",
    body: "Đăng nhập, thêm kỹ năng vào hồ sơ rồi chọn Gợi ý. Mở phần trăm phù hợp để xem kỹ năng còn thiếu. Chọn Xem nhóm để gửi yêu cầu tham gia.",
  },
  {
    title: "Tìm lớp học vượt",
    icon: BookOpen,
    href: "/courses",
    body: "Nhập mã hoặc tên môn, chọn học phần rồi xem nhóm đang mở. Nếu chưa có nhóm, bạn có thể đề xuất mở nhóm khi học phần cho phép.",
  },
  {
    title: "Tuyển thành viên",
    icon: MessagesSquare,
    href: "/recruitment",
    body: "Chọn Đăng bài mới. Trưởng nhóm có thể gắn nhóm đồ án và ghi các vai trò cần tuyển. Bài sẽ xuất hiện sau khi được duyệt.",
  },
  {
    title: "Lưu tài liệu",
    icon: Files,
    href: "/resources",
    body: "Chọn Thêm tài liệu, chọn học phần và dán liên kết HTTPS. Mặc định chỉ bạn thấy. Nếu chọn chia sẻ, tài liệu sẽ được gửi duyệt.",
  },
  {
    title: "Tải lịch sự kiện",
    icon: Calendar,
    href: "/events",
    body: "Tìm sự kiện hoặc hạn tuyển rồi chọn Tải lịch. Mở tệp .ics bằng ứng dụng lịch trên điện thoại hoặc máy tính.",
  },
  {
    title: "Cập nhật hồ sơ",
    icon: UserRound,
    href: "/profile",
    body: "Thêm kỹ năng, vai trò mong muốn, GitHub và portfolio vào hồ sơ. Chọn Lưu thay đổi trước khi rời trang.",
  },
];

export default function HelpPage() {
  const [query, setQuery] = useState("");
  const list = guides.filter((g) => matchesVietnameseQuery(g.title + " " + g.body, query));
  return (
    <div className="space-y-5">
      <header className="rounded-xl border border-border bg-linear-to-br from-surface-subtle to-bg p-5">
        <p className="mb-2 text-xs font-semibold tracking-widest text-primary uppercase">Trợ giúp</p>
        <h1 className="text-xl font-semibold tracking-tight">Bạn cần hỗ trợ gì?</h1>
      </header>
      <div className="relative">
        <Search className="absolute top-3 left-3 size-4 text-text-secondary" aria-hidden />
        <Input
          type="search"
          className="pl-10"
          aria-label="Tìm hướng dẫn"
          placeholder="Tìm theo tính năng hoặc câu hỏi…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {!query && (
        <nav aria-label="Bắt đầu" className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 text-xs font-semibold tracking-widest text-text-secondary uppercase">
            Bắt đầu
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {guides.slice(0, 4).map((g, i) => (
              <Link
                key={g.href}
                href={g.href}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface-subtle px-4 text-sm hover:border-primary"
              >
                {i + 1}. {g.title}
                <ArrowUpRight className="ml-auto size-4" aria-hidden />
              </Link>
            ))}
          </div>
        </nav>
      )}
      <div className="grid items-start gap-3 sm:grid-cols-2">
        {list.map(({ title, body, icon: Icon, href }) => (
          <details key={title} className="group rounded-xl border border-border bg-surface p-5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold">
              <span>
                <Icon className="mb-3 size-5 text-primary" aria-hidden />
                {title}
              </span>
              <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
            </summary>
            <p className="my-3 text-sm leading-relaxed text-text-secondary">{body}</p>
            <Link
              className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-primary"
              href={href}
            >
              Mở trang <ArrowUpRight size={16} aria-hidden />
            </Link>
          </details>
        ))}
      </div>
      {!list.length && (
        <p role="status">
          Không tìm thấy hướng dẫn.{" "}
          <button type="button" className="text-primary underline" onClick={() => setQuery("")}>
            Xóa tìm kiếm
          </button>
        </p>
      )}
    </div>
  );
}
