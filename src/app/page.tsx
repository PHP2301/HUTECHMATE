import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";
import { ArrowRight, ArrowUpRight, CodeXml, LibraryBig } from "lucide-react";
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
  },
  {
    href: "/recruitment",
    label: "Bảng tin sinh viên",
    detail: "Đăng tin tìm nhóm, tuyển thành viên hoặc gửi lời mời kết nối.",
  },
  {
    href: "/resources",
    label: "Tài liệu học phần",
    detail: "Tìm tài liệu, kho mã nguồn theo mã môn và lưu liên kết riêng.",
  },
  {
    href: "/events",
    label: "Sự kiện",
    detail: "Theo dõi hội thảo, cuộc thi và tải lịch hạn tuyển về máy.",
  },
  {
    href: "/courses",
    label: "Tìm lớp học vượt",
    detail: "Tra cứu học phần, tìm lớp có sẵn hoặc đề xuất mở nhóm mới.",
  },
  {
    href: "/my-groups",
    label: "Nhóm của tôi",
    detail: "Xem các nhóm đã tham gia, theo dõi và duyệt đơn xin vào nhóm.",
  },
  {
    href: "/help",
    label: "Trung tâm trợ giúp",
    detail: "Tìm hướng dẫn gửi đơn, chia sẻ tài liệu và tải lịch.",
  },
];

function Illustration({ index }: { index: number }) {
  return (
    <div className={styles.demo} aria-hidden>
      {index === 0 && (
        <div className={styles.sample}>
          <div>
            <small>Ví dụ ghép nhóm</small>
            <em>67% phù hợp</em>
          </div>
          <div>
            <i>LT</i>
            <div>
              <b>Lịch tự học</b>
              <br />
              <small>Đang tìm bạn làm Frontend</small>
            </div>
          </div>
          <footer>
            <span>React</span>
            <span>TypeScript</span>
            <span>CMP436</span>
          </footer>
        </div>
      )}
      {index === 1 && (
        <code>
          <small>{"// Tin tìm nhóm mẫu"}</small>
          <br />
          const <strong>team</strong> = {"{"}
          <br /> &nbsp; môn: <span>&quot;CMP436&quot;</span>,<br /> &nbsp; cần:{" "}
          <span>&quot;UI/UX&quot;</span>
          <br />
          {"}"}
          <br />
          <strong>kếtNối</strong>(team)
        </code>
      )}
      {index === 2 && (
        <>
          <div className={styles.line}>
            <LibraryBig size={16} /> CMP175 · React
          </div>
          <div className={styles.line}>
            <CodeXml size={16} /> COS122 · PostgreSQL
          </div>
        </>
      )}
      {index === 3 && (
        <>
          <div className={styles.event}>
            <div>
              <em>Hội thảo</em>
              <small>Ví dụ</small>
            </div>
            Thiết kế giao diện di động
          </div>
          <div className={styles.event}>
            <div>
              <em>Hạn tuyển</em>
              <small>CMP436</small>
            </div>
            Đồ án chuyên ngành
          </div>
        </>
      )}
    </div>
  );
}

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
        <BrandMark />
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
          <h2 id="discover">Cùng nhau làm đồ án</h2>
          <p>Từ lúc tìm đồng đội đến khi chốt nhóm, bạn có thể theo dõi mọi thứ ngay trên <strong>UniMate</strong>.</p>
          <nav className={styles.showcase} aria-label="Khám phá UniMate">
            {destinations.slice(0, 4).map(({ href, label, detail }, index) => (
              <Link key={href} href={href}>
                <div>
                  <h3>
                    {label}
                    <ArrowUpRight size={18} aria-hidden />
                  </h3>
                  <p>{detail}</p>
                </div>
                <Illustration index={index} />
              </Link>
            ))}
          </nav>
          <nav className={styles.more} aria-label="Học tập và hỗ trợ">
            {destinations.slice(4).map(({ href, label, detail }, index) => (
              <Link href={href} key={href}>
                <small>{["Học phần", "Cộng tác", "Hỗ trợ"][index]}</small>
                <h3>{label}</h3>
                <p>{detail}</p>
              </Link>
            ))}
          </nav>
          <div className={styles.ready}>
            <h2>Sẵn sàng tìm nhóm?</h2>
            <p>
              {user
                ? "Khám phá các nhóm đang cần kỹ năng của bạn."
                : "Đăng nhập để xem nhóm phù hợp với kỹ năng của bạn."}
            </p>
            {actions}
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <strong>UniMate</strong>
        <p>Nền tảng độc lập — không phải hệ thống chính thức của HUTECH</p>
        <nav aria-label="Liên kết pháp lý">
          <Link href="/privacy">Chính sách bảo mật</Link>
          <Link href="/terms">Điều khoản sử dụng</Link>
        </nav>
      </footer>
    </div>
  );
}
