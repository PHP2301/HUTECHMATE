import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FolderKanban,
  Layers,
  MessageSquare,
  ShieldAlert,
  Users,
} from "lucide-react";
import { getVerifiedUser } from "@/lib/auth/session";
import { PublicHeader } from "@/components/layout/public-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export default async function HomePage() {
  const user = await getVerifiedUser();

  return (
    <div className="flex min-h-screen flex-col bg-[#FDF8FA] text-[#1F1219]">
      <PublicHeader isAuthenticated={Boolean(user)} />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-[#F3DCE6] bg-[#FFFFFF]">
          <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
            <div className="min-w-0 space-y-6 lg:col-span-6 motion-safe:fade-up">
              <div className="inline-flex items-center gap-2 rounded-md border border-[#F3DCE6] bg-[#FDF2F8] px-3 py-1 text-xs font-medium text-[#9D174D]">
                <Layers className="h-3.5 w-3.5 text-[#BE185D]" strokeWidth={1.75} aria-hidden="true" />
                <span>Không gian kết nối học tập dành cho sinh viên</span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#1F1219] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
                Tìm đúng nhóm. Học đúng kế hoạch.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#6B5B65] sm:text-lg">
                Kết nối sinh viên có cùng nhu cầu học tập và tìm đồng đội phù hợp cho đồ án.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button asChild size="lg">
                  <Link href="/projects">
                    <span>Tìm nhóm đồ án</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/courses">Tìm lớp học vượt</Link>
                </Button>
              </div>

              <p className="flex items-start gap-2 text-xs leading-relaxed text-[#6B5B65]">
                <ShieldAlert
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6B5B65]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>
                  Nền tảng độc lập — không phải hệ thống chính thức của HUTECH. Sĩ số đề xuất chỉ phục vụ tập hợp nhu cầu tham khảo.
                </span>
              </p>
            </div>

            {/* Bespoke Static JSX Product Preview Panel */}
            <div className="min-w-0 lg:col-span-6 motion-safe:fade-up">
              <div
                aria-label="Giao diện minh họa không gian làm việc UniMate"
                className="rounded-xl border border-[#F3DCE6] bg-[#FDF8FA] p-4 sm:p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#F3DCE6] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E5C7D5]" aria-hidden="true" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E5C7D5]" aria-hidden="true" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E5C7D5]" aria-hidden="true" />
                    <span className="ml-2 text-xs font-medium text-[#6B5B65]">
                      Mẫu giao diện tổng quan
                    </span>
                  </div>
                  <Badge variant="secondary">Minh họa</Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {/* Sample Project Match Card */}
                  <div className="min-w-0 rounded-xl border border-[#F3DCE6] bg-[#FFFFFF] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="primary">Đồ án chuyên ngành</Badge>
                      <span className="text-xs font-semibold text-[#BE185D] tabular-nums">
                        Phù hợp 83%
                      </span>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#1F1219]">
                        Hệ thống quản lý lịch học nhóm
                      </p>
                      <p className="text-xs text-[#6B5B65] line-clamp-2">
                        Cần thành viên phụ trách giao diện React và kiểm thử API.
                      </p>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FCE7F3]">
                      <div className="h-full w-[83%] rounded-full bg-[#BE185D] motion-safe:grow-bar" />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-md border border-[#F3DCE6] bg-[#FCE7F3] px-2 py-0.5 text-[11px] font-medium text-[#9D174D]">
                        TypeScript
                      </span>
                      <span className="rounded-md border border-[#F3DCE6] bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#6B5B65]">
                        PostgreSQL
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#F3DCE6] pt-2.5 text-xs text-[#6B5B65]">
                      <span className="inline-flex items-center gap-1 font-medium text-[#1F1219] tabular-nums">
                        <Users className="h-3.5 w-3.5 text-[#6B5B65]" strokeWidth={1.75} aria-hidden="true" />
                        3/4 thành viên
                      </span>
                      <span className="font-medium text-[#BE185D]">Đang tuyển</span>
                    </div>
                  </div>

                  {/* Sample Study Group Card */}
                  <div className="min-w-0 rounded-xl border border-[#F3DCE6] bg-[#FFFFFF] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-md bg-[#FDF2F8] border border-[#F3DCE6] px-2 py-0.5 font-mono text-xs font-medium text-[#BE185D]">
                        CMP175
                      </span>
                      <Badge variant="success">Đã đạt sĩ số đề xuất</Badge>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#1F1219]">
                        Nhóm học vượt Lập trình Web
                      </p>
                      <p className="text-xs text-[#6B5B65] tabular-nums">
                        Học kỳ 2 · 3 tín chỉ
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#1F1219] tabular-nums">
                          15/15 thành viên mục tiêu
                        </span>
                      </div>
                      <Progress value={15} max={15} variant="success" aria-label="Sĩ số minh họa 15 trên 15" />
                    </div>
                    <div className="flex items-center justify-between border-t border-[#F3DCE6] pt-2.5 text-xs text-[#6B5B65]">
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Phòng trao đổi nhóm
                      </span>
                      <span className="font-medium text-[#15803D]">Sẵn sàng</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Two Concise Feature Sections */}
        <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="hover:border-[#E5C7D5]">
              <CardHeader>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg border border-[#F3DCE6] bg-[#FCE7F3] text-[#BE185D]">
                  <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <CardTitle className="text-lg">Học vượt theo nhu cầu</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed text-[#6B5B65]">
                  Chọn học phần trực tiếp từ danh mục chuẩn hóa, tập hợp nhóm sinh viên có cùng nhu cầu học vượt, học lại hoặc học cải thiện theo từng học kỳ.
                </p>
                <ul className="space-y-2 text-sm text-[#1F1219]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Tìm kiếm học phần có dấu hoặc không dấu nhanh chóng</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Theo dõi sĩ số mục tiêu rõ ràng, tránh tham gia trùng lặp</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Tự động định tuyến học phần đồ án sang đúng phân hệ tìm nhóm</span>
                  </li>
                </ul>
                <div className="pt-1">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/courses">
                      <span>Khám phá danh mục học phần</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:border-[#E5C7D5]">
              <CardHeader>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg border border-[#F3DCE6] bg-[#FCE7F3] text-[#BE185D]">
                  <FolderKanban className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <CardTitle className="text-lg">Nhóm đồ án theo kỹ năng</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed text-[#6B5B65]">
                  Tìm nhóm đồ án chuyên ngành hoặc đồ án tốt nghiệp dựa trên kỹ năng thực tế, vai trò đang thiếu và mức độ phù hợp minh bạch.
                </p>
                <ul className="space-y-2 text-sm text-[#1F1219]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Phân tách rõ kỹ năng bắt buộc và kỹ năng ưu tiên</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Gửi yêu cầu tham gia kèm vai trò mong muốn, trưởng nhóm xét duyệt trực tiếp</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Trao đổi nhóm và nhắn tin riêng an toàn ngay sau khi kết nối</span>
                  </li>
                </ul>
                <div className="pt-1">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/projects">
                      <span>Xem các nhóm đồ án</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      {/* Compact Footer */}
      <footer className="border-t border-[#F3DCE6] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-6 text-xs text-[#6B5B65] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="space-y-1">
            <p className="font-semibold text-[#1F1219]">UniMate</p>
            <p>Nền tảng độc lập — không phải hệ thống chính thức của HUTECH</p>
          </div>
          <nav aria-label="Liên kết pháp lý" className="flex flex-wrap items-center gap-4">
            <Link
              href="/privacy"
              className="inline-flex min-h-[44px] sm:min-h-0 items-center rounded py-1 hover:text-[#BE185D] transition-colors"
            >
              Chính sách bảo mật
            </Link>
            <Link
              href="/terms"
              className="inline-flex min-h-[44px] sm:min-h-0 items-center rounded py-1 hover:text-[#BE185D] transition-colors"
            >
              Điều khoản sử dụng
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
