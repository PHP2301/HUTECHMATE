"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
import { matchesVietnameseQuery } from "@/lib/security/vietnamese";
import { paginateItems } from "@/lib/utils/pagination";
import type { CourseListItem, StudyGroupListItem } from "@/types/domain";

export interface CoursesBrowserProps {
  courses: CourseListItem[];
  studyGroups: StudyGroupListItem[];
  isAuthenticated: boolean;
}

const CATEGORY_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "korean", label: "Tiếng Hàn" },
  { value: "general", label: "Đại cương" },
  { value: "core", label: "Cơ sở & Chuyên ngành" },
  { value: "elective", label: "Tự chọn" },
  { value: "project", label: "Đồ án" },
  { value: "internship", label: "Thực tập" },
  { value: "physical_education", label: "Giáo dục thể chất" },
  { value: "national_defense", label: "Giáo dục quốc phòng" },
];

export function CoursesBrowser(props: CoursesBrowserProps) {
  const params = useSearchParams();
  return <CourseResults key={params.toString()} {...props} />;
}

function CourseResults({ courses: catalog, studyGroups: groups, isAuthenticated }: CoursesBrowserProps) {
  const params = useSearchParams();
  const initialQuery = params.get("q") ?? "";
  const initialCredits = params.get("credits") || "all";
  const initialCategory = params.get("category") || "all";
  const initialOnlyRecruiting = params.get("recruiting") === "1";
  const initialTab = params.get("tab") === "groups" ? "groups" : "courses";
  const number = Number(params.get("page"));
  const requested = Number.isSafeInteger(number) && number > 0 ? number : 1;
  const pageSize = initialTab === "groups" ? 6 : 5;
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

  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const eligible = (item: CourseListItem, credit: string, type: string, recruiting: boolean) =>
    (credit === "all" || String(item.credits) === credit) &&
    (type === "all" || (type === "korean" ? item.code.startsWith("KOR") : item.category === type)) &&
    (!recruiting || item.activeStudyGroupCount > 0);
  const candidates = catalog.filter(item => eligible(item, initialCredits, initialCategory, initialOnlyRecruiting));
  const ids = new Set(candidates.map(item => item.id));
  const matches = (item: CourseListItem, term: string) => matchesVietnameseQuery(item.code + " " + item.name, term);
  const coursePage = paginateItems(candidates.filter(item => matches(item, initialQuery)), requested, 5);
  const groupPage = paginateItems(groups.filter(group => ids.has(group.courseId) &&
    matchesVietnameseQuery([group.courseCode, group.courseName, group.title].join(" "), initialQuery)), requested, 6);
  const { items: courses, total: totalCourses } = coursePage;
  const { items: studyGroups, total: totalStudyGroups } = groupPage;
  const page = initialTab === "groups" ? groupPage.page : coursePage.page;
  const suggestions = open && query.trim() ? catalog.filter(item =>
    eligible(item, credits, category, onlyRecruiting) && matches(item, query)).slice(0, 5) : [];
  function navigate(url: string) {
    setOpen(false);
    window.history.pushState(null, "", url);
  }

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
    navigate(buildUrl({ page: 1 }));
  };

  const pageHref = (page: number) => buildUrl({
    page,
    query: initialQuery,
    credits: initialCredits,
    category: initialCategory,
    onlyRecruiting: initialOnlyRecruiting,
  });

  const handleResetFilters = () => {
    setQuery("");
    setCredits("all");
    setCategory("all");
    setOnlyRecruiting(false);
    navigate(tab === "groups" ? "/courses?tab=groups" : "/courses");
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
    <div className="space-y-4">
      <form
        onSubmit={handleFilterSubmit}
        className="rounded-xl border border-border bg-surface p-3 sm:p-4"
      >
        <div className="grid grid-cols-2 gap-2 md:grid-cols-12 md:gap-3">
          <div className="relative col-span-2 md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
              aria-hidden="true"
            />
            <Input
              type="search"
              role="combobox"
              autoComplete="off"
              aria-autocomplete="list"
              aria-expanded={suggestions.length > 0}
              aria-controls="course-suggestions"
              aria-activedescendant={suggestions[active] ? "suggest-" + active : undefined}
              onFocus={() => setOpen(true)}
              onBlur={() => { setOpen(false); setActive(-1); }}
              onKeyDown={event => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Escape") { setOpen(false); setActive(-1); }
                if (!suggestions.length) return;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  const n = suggestions.length;
                  setActive(event.key === "ArrowDown" ? (active + 1) % n : active <= 0 ? n - 1 : active - 1);
                }
                if (event.key === "Enter" && suggestions[active]) {
                  event.preventDefault();
                  navigate(buildUrl({ query: suggestions[active].code }));
                }
              }}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(-1); }}
              placeholder="Tìm mã hoặc tên học phần"
              aria-label="Tìm kiếm học phần"
              className="pl-9"
              maxLength={100}
            />
            <ul id="course-suggestions" role="listbox" aria-label="Gợi ý học phần" hidden={!suggestions.length}
              className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-border bg-surface shadow-lg">
              {suggestions.map((item, index) => (
                <li key={item.id} id={"suggest-" + index} role="option" aria-selected={active === index}
                  className="flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-surface-subtle aria-selected:bg-primary-container"
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => navigate(buildUrl({ query: item.code }))}>
                  <span className="font-mono text-xs text-primary">{item.code}</span>{item.name}
                </li>
              ))}
            </ul>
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

          <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 md:contents">
            <Button type="submit" className="order-last px-6 md:order-none md:col-span-2">
              Lọc
            </Button>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:col-span-12">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyRecruiting}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setOnlyRecruiting(checked);
                    navigate(buildUrl({ onlyRecruiting: checked, page: 1 }));
                  }}
                  className="h-4 w-4 rounded border-border-strong accent-primary"
                />
                <span>Chỉ môn có nhóm mở</span>
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          </div>
        </div>
      </form>

      <Tabs
        value={tab}
        onValueChange={(nextVal) => {
          const nextTab = nextVal === "groups" ? "groups" : "courses";
          setTab(nextTab);
          navigate(buildUrl({ tab: nextTab, page: 1 }));
        }}
      >
        <TabsList className="max-sm:flex max-sm:justify-between max-sm:[&>button]:px-2">
          <TabsTrigger value="courses">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Môn học ({totalCourses})</span>
          </TabsTrigger>
          <TabsTrigger value="groups">
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Nhóm đang mở ({totalStudyGroups})</span>
          </TabsTrigger>
        </TabsList>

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
              <div className="overflow-hidden rounded-xl border border-border bg-surface">
                {courses.map((course) => (
                  <CourseRowCard
                    key={course.id}
                    course={course}
                    className="gap-2 rounded-none border-0 px-3 py-2.5 not-first:border-t hover:bg-surface-subtle/60 sm:px-4"
                  />
                ))}
              </div>
              <Pagination
                page={page}
                pageSize={pageSize}
                totalCount={totalCourses}
                createHref={pageHref}
                onPageChange={(nextPage) => router.push(pageHref(nextPage))}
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
                createHref={pageHref}
                onPageChange={(nextPage) => router.push(pageHref(nextPage))}
              />
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
