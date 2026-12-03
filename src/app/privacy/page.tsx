import Link from "next/link";

export const metadata = {
  title: "Chính sách quyền riêng tư — UniMate",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-[#0F172A]">
      <Link href="/" className="text-sm font-medium text-[#2563EB] hover:underline">
        Quay lại trang chủ
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Chính sách quyền riêng tư</h1>
      <p className="mt-2 text-sm text-[#64748B]">Cập nhật lần cuối: 03/12/2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#334155]">
        <section>
          <h2 className="text-base font-semibold text-[#0F172A]">1. Dữ liệu thu thập</h2>
          <p className="mt-2">
            UniMate chỉ thu thập thông tin cần thiết để kết nối nhóm học tập và đồ án: tên hiển thị, trường, khoa/viện,
            ngành học, năm học, kỹ năng chuyên môn, vị trí mong muốn và email xác thực tài khoản.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#0F172A]">2. Bảo vệ thông tin riêng tư</h2>
          <p className="mt-2">
            Email cá nhân, số điện thoại và mã số sinh viên (nếu bạn tự nguyện cung cấp) được lưu ở bảng riêng
            và không hiển thị công khai cho người dùng khác. UniMate tuyệt đối không yêu cầu mật khẩu tài khoản cổng
            thông tin nội bộ của nhà trường và không thu thập bảng điểm cá nhân vào danh mục môn học.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#0F172A]">3. Quyền kiểm soát tin nhắn và tài khoản</h2>
          <p className="mt-2">
            Tin nhắn nhóm chỉ hiển thị với thành viên đang tham gia nhóm. Tin nhắn riêng chỉ mở khi cả hai sinh viên chấp
            nhận kết nối. Bạn có thể yêu cầu xóa tài khoản trong mục Cài đặt bất kỳ lúc nào.
          </p>
        </section>
      </div>
    </main>
  );
}
