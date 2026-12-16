"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Search, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { paginateItems } from "@/lib/utils/pagination";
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

const ADMIN_COURSES_PER_PAGE = 6;

const CATEGORY_LABELS: Record<string, string> = {
  general: "Đại cương",
  core: "Cơ sở / Chuyên ngành",
  elective: "Tự chọn",
  project: "Đồ án",
  internship: "Thực tập",
  physical_education: "GDTC",
  national_defense: "GDQP",
};

function courseCategory(course: AdminCourseItem) {
  if (!course.linkedProjectType) return CATEGORY_LABELS[course.category] ?? course.category;
  return (
    <Badge variant="primary">
      {course.linkedProjectType === "specialized" ? "Đồ án chuyên ngành" : "Đồ án tốt nghiệp"}
    </Badge>
  );
}

export function AdminCoursesManager({
  courses,
  summary,
  universities,
}: AdminCoursesManagerProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [query, setQuery] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);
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
  const catalog = paginateItems(filteredCourses, page, ADMIN_COURSES_PER_PAGE);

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

  const totals = [
    { label: "Học phần", value: summary.totalCourses },
    { label: "Tổng tín chỉ", value: summary.totalCredits },
    { label: "TC ngoài GDTC/GDQP", value: summary.creditsWithoutPeAndDefense },
    { label: "GDQP (0 TC)", value: summary.defenseCourseCount },
  ];

  return (
    <Tabs defaultValue="catalog" className="space-y-4">
      <TabsList aria-label="Quản lý học phần">
        <TabsTrigger value="catalog"><BookOpen className="size-4" aria-hidden="true" /> Danh mục</TabsTrigger>
        <TabsTrigger value="import"><Upload className="size-4" aria-hidden="true" /> Nhập học phần</TabsTrigger>
      </TabsList>

      <TabsContent value="catalog" className="mt-0 space-y-4">
        <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-surface-subtle sm:grid-cols-4">
          {totals.map(({ label, value }) => (
            <div key={label} className="px-3 py-2.5">
              <dt className="text-xs font-medium text-text-secondary">{label}</dt>
              <dd className="text-xl font-bold tabular-nums text-text-primary">{value}</dd>
            </div>
          ))}
        </dl>
        <Card>
          <CardHeader className="gap-3 max-sm:p-3">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-8">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Tìm kiếm học phần"
                  placeholder="Tìm mã hoặc tên học phần"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  className="pl-9"
                />
              </div>
              <div className="sm:col-span-4">
                <NativeSelect
                  aria-label="Lọc theo nhóm học phần"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(1);
                  }}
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
            {filteredCourses.length !== courses.length && (
              <CardTitle aria-live="polite">{filteredCourses.length} học phần phù hợp</CardTitle>
            )}
          </CardHeader>

          <CardContent className="space-y-3 max-sm:p-3 max-sm:pt-0">
            {filteredCourses.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="Chưa có học phần nào phù hợp"
              />
            ) : (
              <div className="overflow-hidden rounded-xl border border-border">
                <table className="w-full text-left text-sm max-sm:table-fixed">
                  <thead className="border-b border-border bg-bg text-xs text-text-secondary">
                    <tr>
                      <th className="rounded-tl-xl px-3 py-2.5 font-semibold">Học phần</th>
                      <th className="hidden px-3 py-2.5 font-semibold sm:table-cell">Tín chỉ</th>
                      <th className="hidden px-3 py-2.5 font-semibold sm:table-cell">Loại</th>
                      <th className="w-20 rounded-tr-xl py-2.5 text-center font-semibold sm:w-auto sm:px-3">
                        Mở nhóm<span className="max-sm:sr-only"> học vượt</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface">
                    {catalog.items.map((course) => (
                      <tr key={course.id}>
                        <td className="wrap-anywhere px-3 py-2.5">
                          <p className="font-medium text-text-primary">{course.name}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-secondary">
                            <span className="font-mono text-xs text-text-secondary">{course.code}</span>
                            <span className="sm:hidden">· {course.credits} tín chỉ</span>
                            {course.isDemo && <Badge variant="warning">Dữ liệu mẫu</Badge>}
                          </div>
                          <div className="mt-0.5 text-xs text-text-secondary sm:hidden">
                            {courseCategory(course)}
                          </div>
                        </td>
                        <td className="hidden px-3 py-2.5 tabular-nums text-text-primary sm:table-cell">{course.credits}</td>
                        <td className="hidden px-3 py-2.5 text-xs text-text-secondary sm:table-cell">
                          {courseCategory(course)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-center">
                            <Switch
                              checked={course.allowStudyGroup}
                              disabled={updatingId === course.id}
                              aria-label={`Cho phép mở nhóm học vượt cho ${course.code}`}
                              onCheckedChange={(checked) =>
                                void handleToggleStudyGroup(course, Boolean(checked))
                              }
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              page={catalog.page}
              pageSize={catalog.pageSize}
              totalCount={catalog.total}
              onPageChange={setPage}
            />
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="import" forceMount className="data-[state=inactive]:hidden">
        <CourseImportWizard universities={universities} onImportSuccess={() => router.refresh()} />
      </TabsContent>
    </Tabs>
  );
}
