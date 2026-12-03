"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/shared/empty-state";
import type {
  AdminCourseItem,
  AdminUniversityItem,
} from "@/features/admin/queries";
import { toggleCourseStudyGroupAction } from "@/features/courses/actions";
import { CourseImportWizard } from "@/features/courses/components/course-import-wizard";
import type { CatalogCreditSummary } from "@/features/courses/parser";

export interface AdminCoursesManagerProps {
  courses: AdminCourseItem[];
  summary: CatalogCreditSummary;
  universities: AdminUniversityItem[];
}

const CATEGORY_LABELS: Record<string, string> = {
  general: "Đại cương",
  core: "Cơ sở / Chuyên ngành",
  elective: "Tự chọn",
  project: "Đồ án",
  internship: "Thực tập",
  physical_education: "GDTC",
  national_defense: "GDQP",
};

export function AdminCoursesManager({
  courses,
  summary,
  universities,
}: AdminCoursesManagerProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [query, setQuery] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);

  const filteredCourses = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((course) => {
      if (categoryFilter !== "all" && course.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        course.code.toLowerCase().includes(q) ||
        course.name.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, courses, query]);

  const handleToggleStudyGroup = async (course: AdminCourseItem, nextAllow: boolean) => {
    setUpdatingId(course.id);
    try {
      const res = await toggleCourseStudyGroupAction({
        courseId: course.id,
        allow: nextAllow,
      });
      if (!res.ok) {
        toast({
          title: "Không thể cập nhật học phần",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: `Đã cập nhật ${course.code}`,
        description: nextAllow
          ? "Cho phép sinh viên mở nhóm học vượt cho học phần này."
          : "Đã tắt quyền mở nhóm học vượt cho học phần này.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Catalog Credit Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[#64748B]">Tổng số học phần</p>
            <p className="mt-1 text-2xl font-bold text-[#0F172A]">{summary.totalCourses}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[#64748B]">Tổng tín chỉ danh mục</p>
            <p className="mt-1 text-2xl font-bold text-[#0F172A]">{summary.totalCredits}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[#64748B]">TC không tính GDTC &amp; GDQP</p>
            <p className="mt-1 text-2xl font-bold text-[#2563EB]">
              {summary.creditsWithoutPeAndDefense}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[#64748B]">Học phần GDQP (0 TC)</p>
            <p className="mt-1 text-2xl font-bold text-[#0F172A]">
              {summary.defenseCourseCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 8-step Import Wizard */}
      <CourseImportWizard
        universities={universities}
        onImportSuccess={() => router.refresh()}
      />

      {/* Existing Course Catalog Management */}
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Quản lý danh mục học phần ({filteredCourses.length})</CardTitle>
              <p className="mt-1 text-xs text-[#64748B]">
                Bật hoặc tắt quyền tạo nhóm học vượt cho từng học phần. Mọi thay đổi được ghi nhận vào nhật ký kiểm duyệt.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-8">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <Input
                aria-label="Tìm kiếm học phần"
                placeholder="Tìm theo mã học phần hoặc tên môn..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="sm:col-span-4">
              <NativeSelect
                aria-label="Lọc theo nhóm học phần"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">Tất cả loại học phần</option>
                <option value="general">Đại cương</option>
                <option value="core">Cơ sở / Chuyên ngành</option>
                <option value="elective">Tự chọn</option>
                <option value="project">Đồ án</option>
                <option value="internship">Thực tập</option>
                <option value="physical_education">GDTC</option>
                <option value="national_defense">GDQP</option>
              </NativeSelect>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filteredCourses.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="Chưa có học phần nào phù hợp"
              description="Hãy thử thay đổi bộ lọc tìm kiếm hoặc import danh mục học phần mới ở biểu mẫu phía trên."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Mã HP</th>
                    <th className="px-4 py-3 font-semibold">Tên học phần</th>
                    <th className="px-4 py-3 font-semibold">Tín chỉ</th>
                    <th className="px-4 py-3 font-semibold">Loại</th>
                    <th className="px-4 py-3 font-semibold">Điều hướng đồ án</th>
                    <th className="px-4 py-3 font-semibold">Mở nhóm học vượt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                  {filteredCourses.map((course) => (
                    <tr key={course.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0F172A]">
                        <div className="flex items-center gap-1.5">
                          <span>{course.code}</span>
                          {course.isDemo && <Badge variant="warning">DEMO</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-[#0F172A]">{course.name}</td>
                      <td className="px-4 py-3 text-sm text-[#0F172A]">{course.credits} TC</td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {CATEGORY_LABELS[course.category] ?? course.category}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {course.linkedProjectType ? (
                          <Badge variant="primary">
                            {course.linkedProjectType === "specialized"
                              ? "Đồ án chuyên ngành"
                              : "Đồ án tốt nghiệp"}
                          </Badge>
                        ) : (
                          <span className="text-[#64748B]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Switch
                            checked={course.allowStudyGroup}
                            disabled={updatingId === course.id}
                            aria-label={`Cho phép mở nhóm học vượt cho ${course.code}`}
                            onCheckedChange={(checked) =>
                              void handleToggleStudyGroup(course, Boolean(checked))
                            }
                          />
                          <span className="text-xs text-[#64748B]">
                            {course.allowStudyGroup ? "Đang bật" : "Đang tắt"}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
