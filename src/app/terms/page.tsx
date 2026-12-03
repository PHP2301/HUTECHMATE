import Link from "next/link";

export const metadata = {
  title: "Điều khoản sử dụng — UniMate",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-[#0F172A]">
      <Link href="/" className="text-sm font-medium text-[#2563EB] hover:underline">
        Quay lại trang chủ
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Điều khoản sử dụng</h1>
      <p className="mt-2 text-sm text-[#64748B]">Cập nhật lần cuối: 03/12/2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#334155]">
        <section>
          <h2 className="text-base font-semibold text-[#0F172A]">1. Tính chất độc lập của nền tảng</h2>
          <p className="mt-2">
            UniMate là nền tảng mã nguồn mở độc lập hỗ trợ sinh viên kết nối nhóm học tập. UniMate không đại diện và
            không phải hệ thống chính thức của Trường Đại học Công nghệ TP.HCM (HUTECH).
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#0F172A]">2. Quy định về nhóm học vượt</h2>
          <p className="mt-2">
            Các nhóm đăng ký nhu cầu học vượt, học lại hoặc học cải thiện trên UniMate chỉ nhằm mục đích khảo sát và
            tập hợp số lượng sinh viên có cùng nhu cầu. Việc đạt đủ sĩ số đề xuất không đồng nghĩa với việc nhà trường
            chính thức phê duyệt mở lớp.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#0F172A]">3. Quy tắc ứng xử và kiểm duyệt</h2>
          <p className="mt-2">
            Người dùng chịu trách nhiệm về nội dung bài đăng, yêu cầu tham gia và tin nhắn. Quản trị viên có quyền từ
            chối hoặc ẩn các nhóm, bài đăng vi phạm quy chuẩn học thuật hoặc chứa nội dung không phù hợp.
          </p>
        </section>
      </div>
    </main>
  );
}
