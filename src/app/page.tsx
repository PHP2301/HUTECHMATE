import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CodeXml,
  LibraryBig,
  MessagesSquare,
  Users,
} from "lucide-react";
import { getVerifiedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import styles from "./landing.module.css";

const subjects = [
  ["KHMT", "Khoa học máy tính"],
  ["KTPM", "Kỹ thuật phần mềm"],
  ["CNTT", "Công nghệ thông tin"],
  ["ATTT", "An toàn thông tin"],
] as const;

const destinations = [
  {
    href: "/projects",
    label: "Tìm nhóm đồ án",
    detail: "Xem nhóm còn chỗ và so sánh kỹ năng của bạn với từng vị trí.",
    icon: CodeXml,
  },
  {
    href: "/recruitment",
    label: "Bảng tin sinh viên",
    detail: "Đăng tin tìm nhóm, tuyển thành viên hoặc gửi lời mời kết nối.",
    icon: MessagesSquare,
  },
  {
    href: "/resources",
    label: "Tài liệu học phần",
    detail: "Tìm tài liệu, kho mã nguồn theo mã môn và lưu liên kết riêng.",
    icon: LibraryBig,
  },
  {
    href: "/events",
    label: "Sự kiện",
    detail: "Theo dõi hội thảo, cuộc thi và tải lịch hạn tuyển về máy.",
    icon: CalendarDays,
  },
  {
    href: "/courses",
    label: "Tìm lớp học vượt",
    detail: "Tra cứu học phần, tìm lớp có sẵn hoặc đề xuất mở nhóm mới.",
    icon: BookOpen,
  },
  {
    href: "/my-groups",
    label: "Nhóm của tôi",
    detail: "Xem các nhóm đã tham gia, theo dõi và duyệt đơn xin vào nhóm.",
    icon: Users,
  },
];

export default async function HomePage() {
  const [user, client] = await Promise.all([getVerifiedUser(), createSupabaseServerClient()]);
  const majors = await client
    ?.from("majors")
    .select("id,code")
    .eq("is_active", true)
    .in(
      "code",
      subjects.map(([code]) => code),
    );
  const actions = (
    <div className={styles.actions}>
      <Link href={user ? "/dashboard" : "/login"}>
        {user ? "Tổng quan" : "Đăng nhập"} <ArrowRight size={20} aria-hidden />
      </Link>
      <Link href={user ? "/projects" : "/register"}>{user ? "Tìm nhóm" : "Tạo tài khoản"}</Link>
    </div>
  );

  return (
    <div className={styles.landing}>
      <header className={styles.top}>
        <Link href="/" aria-label="UniMate Trang chủ">
          UniMate
        </Link>
      </header>
      <main>
        <section className={styles.intro} aria-labelledby="welcome">
          <h1 id="welcome">
            Tìm đúng nhóm. <span>Học đúng kế hoạch.</span>
          </h1>
          <p>
            Nơi sinh viên HUTECH tìm đồng đội, chia sẻ tài liệu,
            <br className="hidden sm:block" /> mở nhóm học vượt và cùng nhau làm đồ án.
          </p>
          {actions}
          <div className={styles.subjects}>
            <p>Dành cho sinh viên các ngành</p>
            <ul>
              {subjects.map(([code, title]) => {
                const major = majors?.data?.find((m) => m.code === code);
                return (
                  <li key={code}>
                    {major ? <Link href={"/projects?majorId=" + major.id}>{title}</Link> : title}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
        <section className={styles.features} aria-labelledby="discover">
          <h2 id="discover">Khám phá UniMate</h2>
          <nav aria-label="Khám phá UniMate">
            {destinations.map(({ href, icon: Icon, label, detail }) => (
              <Link key={href} href={href}>
                <Icon size={25} aria-hidden />
                <h3>
                  {label}
                  <ArrowUpRight size={18} aria-hidden />
                </h3>
                <p>{detail}</p>
              </Link>
            ))}
          </nav>
          {actions}
        </section>
      </main>
      <footer className={styles.footer}>
        <p>Nền tảng độc lập — không phải hệ thống chính thức của HUTECH</p>
        <nav aria-label="Liên kết pháp lý">
          <Link href="/privacy">Chính sách bảo mật</Link>
          <Link href="/terms">Điều khoản sử dụng</Link>
        </nav>
      </footer>
    </div>
  );
}
