"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BookOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/shared/empty-state";
import type {
  AdminCourseListItem,
  AdminUniversityOption,
} from "@/features/admin/queries";
import { toggleCourseStudyGroupAction } from "@/features/courses/actions";
import { CourseImportWizard } from "@/features/courses/components/course-import-wizard";
import type { CatalogCreditSummary } from "@/features/courses/parser";
import { matchesVietnameseQuery } from "@/lib/security/vietnamese";

export interface AdminCoursesClientProps {
  courses: AdminCourseListItem[];
  universities: AdminUniversityOption[];
  summary: CatalogCreditSummary;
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

export function AdminCoursesClient({
  courses,
  universities,
  summary,
}: AdminCoursesClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [query, setQuery] = React.useState("");
  const [togglingId, setTogglingId] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    const q = query.trim();
    if (!q) return courses;
    return courses.filter(
      (c) => matchesVietnameseQuery(c.code, q) || matchesVietnameseQuery(c.name, q),
    );
  }, [courses, query]);

  const handleToggleAllowStudyGroup = async (courseId: string, nextValue: boolean) => {
    setTogglingId(courseId);
    try {
      const res = await toggleCourseStudyGroupAction({
        courseId,
        allow: nextValue,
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
        title: "Đã cập nhật chính sách học phần",
        description: nextValue
          ? "Đã bật quyền mở nhóm học vượt."
          : "Đã tắt quyền mở nhóm học vượt.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Catalog Credit Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-text-secondary">Tổng số học phần</p>
            <p className="mt-1 text-2xl font-bold text-text-primary">{summary.totalCourses}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-text-secondary">Tổng số tín chỉ</p>
            <p className="mt-1 text-2xl font-bold text-text-primary">{summary.totalCredits}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-text-secondary">Tín chỉ (trừ GDTC & GDQP)</p>
            <p className="mt-1 text-2xl font-bold text-primary">
              {summary.creditsWithoutPeAndDefense}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-text-secondary">Học phần GDQP (0 tín chỉ)</p>
            <p className="mt-1 text-2xl font-bold text-text-primary">
              {summary.defenseCourseCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 8-step Course Import Wizard from Member 03 */}
      <CourseImportWizard
        universities={universities}
        onImportSuccess={() => router.refresh()}
      />

      {/* Existing Courses Management */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Danh mục học phần hiện có ({filtered.length})</CardTitle>
            <p className="text-xs text-text-secondary">
              Bật hoặc tắt quyền tạo nhóm học vượt cho từng học phần. Môn đồ án (CMP436/CMP497) điều hướng sang module đồ án.
            </p>
          </div>
          <div className="w-full sm:w-72">
            <Input
              aria-label="Tìm học phần theo mã hoặc tên"
              placeholder="Tìm mã môn hoặc tên môn..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="Chưa có học phần phù hợp"
              description="Tải lên tệp CSV/XLSX ở trình hướng dẫn phía trên hoặc điều chỉnh từ khóa tìm kiếm."
            />
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((course) => (
                <div
                  key={course.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="primary" className="font-mono">
                        {course.code}
                      </Badge>
                      <Badge variant="outline">{course.credits} tín chỉ</Badge>
                      <Badge variant="secondary">
                        {CATEGORY_LABELS[course.category] ?? course.category}
                      </Badge>
                      {course.isDemo && <Badge variant="warning">DEMO</Badge>}
                      {course.linkedProjectType && (
                        <Badge variant="outline">
                          Đồ án: {course.linkedProjectType === "graduation" ? "Tốt nghiệp" : "Chuyên ngành"}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm font-medium text-text-primary">{course.name}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-xs text-text-secondary">Cho phép nhóm học vượt</span>
                    <Switch
                      aria-label={`Cho phép nhóm học vượt cho ${course.code}`}
                      checked={course.allowStudyGroup}
                      disabled={togglingId === course.id}
                      onCheckedChange={(checked) =>
                        void handleToggleAllowStudyGroup(course.id, checked)
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
