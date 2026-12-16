import { LegalDocument } from "@/components/shared/legal-document";

export const metadata = {
  title: "Chính sách quyền riêng tư — UniMate",
};

const sections = [
  {
    id: "du-lieu-thu-thap",
    title: "1. Dữ liệu thu thập",
    body: "UniMate chỉ thu thập thông tin cần thiết để kết nối nhóm học tập và đồ án: tên hiển thị, trường, khoa/viện, ngành học, năm học, kỹ năng chuyên môn, vị trí mong muốn và email xác thực tài khoản.",
  },
  {
    id: "bao-ve-thong-tin",
    title: "2. Bảo vệ thông tin riêng tư",
    body: "Email cá nhân, số điện thoại và mã số sinh viên (nếu bạn tự nguyện cung cấp) được lưu ở bảng riêng và không hiển thị công khai cho người dùng khác. UniMate tuyệt đối không yêu cầu mật khẩu tài khoản cổng thông tin nội bộ của nhà trường và không thu thập bảng điểm cá nhân vào danh mục môn học.",
  },
  {
    id: "tin-nhan-va-tai-khoan",
    title: "3. Quyền kiểm soát tin nhắn và tài khoản",
    body: "Tin nhắn nhóm chỉ hiển thị với thành viên đang tham gia nhóm. Tin nhắn riêng chỉ mở khi cả hai sinh viên chấp nhận kết nối. Bạn có thể yêu cầu xóa tài khoản trong mục Cài đặt bất kỳ lúc nào.",
  },
];

export default function PrivacyPage() {
  return <LegalDocument title="Chính sách quyền riêng tư" sections={sections} />;
}
