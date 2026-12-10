"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Search, Users } from "lucide-react";
import { CourseRowCard } from "@/components/shared/course-row-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { StudyGroupCard } from "@/components/shared/study-group-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { joinStudyGroupAction } from "@/features/study-groups/actions";
import type { CourseCategory } from "@/types/database";
import type { CourseListItem, StudyGroupListItem } from "@/types/domain";

export interface CoursesBrowserProps {
  courses: CourseListItem[];
  totalCourses: number;
  studyGroups: StudyGroupListItem[];
  totalStudyGroups: number;
  page: number;
  pageSize: number;
  initialTab: "courses" | "groups";
  initialQuery: string;
  initialCredits: string;
  initialCategory: string;
  initialOnlyRecruiting: boolean;
  isAuthenticated: boolean;
}

const CATEGORY_OPTIONS: Array<{ value: CourseCategory; label: string }> = [
  { value: "general", label: "Đại cương" },
  { value: "core", label: "Cơ sở & Chuyên ngành" },
  { value: "elective", label: "Tự chọn" },
  { value: "project", label: "Đồ án" },
  { value: "internship", label: "Thực tập" },
  { value: "physical_education", label: "Giáo dục thể chất" },
  { value: "national_defense", label: "Giáo dục quốc phòng" },
];

export function CoursesBrowser({
  courses,
  totalCourses,
  studyGroups,
  totalStudyGroups,
  page,
  pageSize,
  initialTab,
  initialQuery,
  initialCredits,
  initialCategory,
  initialOnlyRecruiting,
  isAuthenticated,
}: CoursesBrowserProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [tab, setTab] = React.useState<"courses" | "groups">(initialTab);
  const [query, setQuery] = React.useState<string>(initialQuery);
  const [credits, setCredits] = React.useState<string>(initialCredits);
  const [category, setCategory] = React.useState<string>(initialCategory);
  const [onlyRecruiting, setOnlyRecruiting] = React.useState<boolean>(
    initialOnlyRecruiting,
  );
  const [joiningGroupId, setJoiningGroupId] = React.useState<string | null>(null);

  const buildUrl = React.useCallback(
    (overrides?: {
      tab?: "courses" | "groups";
      page?: number;
      query?: string;
      credits?: string;
      category?: string;
      onlyRecruiting?: boolean;
    }) => {
      const params = new URLSearchParams();
      const nextTab = overrides?.tab ?? tab;
      const nextQuery = overrides?.query ?? query;
      const nextCredits = overrides?.credits ?? credits;
      const nextCategory = overrides?.category ?? category;
      const nextOnlyRecruiting = overrides?.onlyRecruiting ?? onlyRecruiting;
      const nextPage = overrides?.page ?? 1;

      if (nextTab !== "courses") params.set("tab", nextTab);
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      if (nextCredits && nextCredits !== "all") params.set("credits", nextCredits);
      if (nextCategory && nextCategory !== "all") params.set("category", nextCategory);
      if (nextOnlyRecruiting) params.set("recruiting", "1");
      if (nextPage > 1) params.set("page", String(nextPage));

      const qs = params.toString();
      return qs ? `/courses?${qs}` : "/courses";
    },
    [tab, query, credits, category, onlyRecruiting],
  );

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(buildUrl({ page: 1 }));
  };

  const handleResetFilters = () => {
    setQuery("");
    setCredits("all");
    setCategory("all");
    setOnlyRecruiting(false);
    router.push(tab === "groups" ? "/courses?tab=groups" : "/courses");
  };

  const handleJoinGroup = async (groupId: string) => {
    if (!isAuthenticated) {
      router.push("/login?next=/courses?tab=groups");
      return;
    }

    setJoiningGroupId(groupId);
    try {
      const res = await joinStudyGroupAction({
        groupId,
        demandReason: "accelerate",
      });
      if (!res.ok) {
        toast({
          title: "Không thể tham gia nhóm",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: "Đã tham gia nhóm học vượt",
        description:
          res.data.operationalStatus === "target_reached"
            ? "Nhóm đã đạt sĩ số đề xuất."
            : "Bạn đã được ghi nhận vào danh sách thành viên.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setJoiningGroupId(null);
    }
  };

  const hasActiveFilters =
    Boolean(initialQuery) ||
    initialCredits !== "all" ||
    initialCategory !== "all" ||
    initialOnlyRecruiting;

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleFilterSubmit}
        className="rounded-xl border border-[#F3DCE6] bg-[#FFFFFF] p-4"
      >
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B65]"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm mã môn hoặc tên môn (có dấu hoặc không dấu)..."
              aria-label="Tìm kiếm học phần"
              className="pl-9"
            />
          </div>

          <div className="md:col-span-2">
            <NativeSelect
              aria-label="Lọc theo số tín chỉ"
              value={credits}
              onChange={(e) => setCredits(e.target.value)}
            >
              <option value="all">Mọi tín chỉ</option>
              <option value="0">0 tín chỉ (GDQP)</option>
              <option value="1">1 tín chỉ</option>
              <option value="2">2 tín chỉ</option>
              <option value="3">3 tín chỉ</option>
              <option value="4">4 tín chỉ</option>
              <option value="12">12 tín chỉ (ĐATN)</option>
            </NativeSelect>
          </div>

          <div className="md:col-span-3">
            <NativeSelect
              aria-label="Lọc theo nhóm học phần"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">Mọi phân loại</option>
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="flex items-center gap-2 md:col-span-2">
            <Button type="submit" variant="primary" className="w-full">
              Lọc
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3DCE6] pt-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1219] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyRecruiting}
              onChange={(e) => {
                const checked = e.target.checked;
                setOnlyRecruiting(checked);
                router.push(buildUrl({ onlyRecruiting: checked, page: 1 }));
              }}
              className="h-4 w-4 rounded border-[#E5C7D5] accent-[#BE185D]"
            />
            <span>Chỉ hiển thị môn đang có nhóm mở</span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-medium text-[#BE185D] hover:underline cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </form>

      <Tabs
        value={tab}
        onValueChange={(nextVal) => {
          const nextTab = nextVal === "groups" ? "groups" : "courses";
          setTab(nextTab);
          router.push(buildUrl({ tab: nextTab, page: 1 }));
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="courses">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Môn học ({totalCourses})</span>
            </TabsTrigger>
            <TabsTrigger value="groups">
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Nhóm đang mở ({totalStudyGroups})</span>
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/projects">Tìm nhóm đồ án (CMP436 / CMP497)</Link>
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link href="/study-groups/new">Tạo nhóm học vượt</Link>
            </Button>
          </div>
        </div>

        <TabsContent value="courses" className="space-y-4">
          {courses.length === 0 ? (
            hasActiveFilters ? (
              <EmptyState
                icon={BookOpen}
                title="Không tìm thấy học phần phù hợp"
                description="Thử thay đổi từ khóa tìm kiếm (có dấu hoặc không dấu) hoặc đặt lại bộ lọc."
                actionLabel="Đặt lại bộ lọc"
                onAction={handleResetFilters}
              />
            ) : (
              <EmptyState
                icon={BookOpen}
                title="Danh mục học phần đang chờ nhập từ Quản trị viên"
                description="Hệ thống chưa có học phần nào được import vào cơ sở dữ liệu. Quản trị viên có thể tải lên tệp CSV/XLSX danh mục học phần chính thức tại trang quản trị."
                action={
                  <Button asChild variant="outline" size="sm">
                    <Link href="/projects">Chuyển sang phân hệ Đồ án</Link>
                  </Button>
                }
              />
            )
          ) : (
            <>
              <div className="overflow-hidden rounded-xl border border-[#F3DCE6] bg-[#FFFFFF] divide-y divide-[#F3DCE6]">
                {courses.map((course) => (
                  <CourseRowCard
                    key={course.id}
                    course={course}
                    className="rounded-none border-0 hover:bg-[#FDF2F8]/60"
                  />
                ))}
              </div>
              <Pagination
                page={page}
                pageSize={pageSize}
                totalCount={totalCourses}
                createHref={(nextPage) => buildUrl({ tab: "courses", page: nextPage })}
              />
            </>
          )}
        </TabsContent>

        <TabsContent value="groups" className="space-y-4">
          {studyGroups.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Chưa có nhóm học vượt nào đang mở"
              description="Bạn có thể chọn một học phần được phép trong danh mục để mở nhóm tập hợp nhu cầu học vượt, học lại hoặc học cải thiện."
              actionLabel="Tạo nhóm học vượt"
              actionHref="/study-groups/new"
            />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {studyGroups.map((group) => (
                  <StudyGroupCard
                    key={group.id}
                    group={group}
                    onJoin={handleJoinGroup}
                    joining={joiningGroupId === group.id}
                  />
                ))}
              </div>
              <Pagination
                page={page}
                pageSize={pageSize}
                totalCount={totalStudyGroups}
                createHref={(nextPage) => buildUrl({ tab: "groups", page: nextPage })}
              />
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
