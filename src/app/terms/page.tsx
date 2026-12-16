import { LegalDocument } from "@/components/shared/legal-document";

export const metadata = {
  title: "Điều khoản sử dụng — UniMate",
};

const sections = [
  {
    id: "nen-tang-doc-lap",
    title: "1. Tính chất độc lập của nền tảng",
    body: "UniMate là nền tảng mã nguồn mở độc lập hỗ trợ sinh viên kết nối nhóm học tập. UniMate không đại diện và không phải hệ thống chính thức của Trường Đại học Công nghệ TP.HCM (HUTECH).",
  },
  {
    id: "nhom-hoc-vuot",
    title: "2. Quy định về nhóm học vượt",
    body: "Các nhóm đăng ký nhu cầu học vượt, học lại hoặc học cải thiện trên UniMate chỉ nhằm mục đích khảo sát và tập hợp số lượng sinh viên có cùng nhu cầu. Việc đạt đủ sĩ số đề xuất không đồng nghĩa với việc nhà trường chính thức phê duyệt mở lớp.",
  },
  {
    id: "ung-xu-va-kiem-duyet",
    title: "3. Quy tắc ứng xử và kiểm duyệt",
    body: "Người dùng chịu trách nhiệm về nội dung bài đăng, yêu cầu tham gia và tin nhắn. Quản trị viên có quyền từ chối hoặc ẩn các nhóm, bài đăng vi phạm quy chuẩn học thuật hoặc chứa nội dung không phù hợp.",
  },
];

export default function TermsPage() {
  return <LegalDocument title="Điều khoản sử dụng" sections={sections} />;
}
