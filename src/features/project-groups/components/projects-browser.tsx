"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, FolderKanban, Search } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { ProjectGroupCard } from "@/components/shared/project-group-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MajorRow, ProjectType, SkillRow } from "@/types/database";
import type { ProjectGroupListItem } from "@/types/domain";

export interface ProjectsBrowserProps {
  groups: ProjectGroupListItem[];
  totalGroups: number;
  recommendedGroups: ProjectGroupListItem[];
  majors: MajorRow[];
  skills: SkillRow[];
  page: number;
  pageSize: number;
  initialProjectType: ProjectType;
  initialQuery: string;
  initialMajorId: string;
  initialSkillId: string;
  initialRole: string;
  initialOnlyMissingSlots: boolean;
  isAuthenticated: boolean;
}

const COMMON_ROLES = [
  "Frontend",
  "Backend",
  "Fullstack",
  "Mobile",
  "UI/UX",
  "Data",
  "AI",
  "DevOps",
  "QA/Tester",
] as const;

export function ProjectsBrowser({
  groups,
  totalGroups,
  recommendedGroups,
  majors,
  skills,
  page,
  pageSize,
  initialProjectType,
  initialQuery,
  initialMajorId,
  initialSkillId,
  initialRole,
  initialOnlyMissingSlots,
  isAuthenticated,
}: ProjectsBrowserProps) {
  const router = useRouter();

  const [projectType, setProjectType] =
    React.useState<ProjectType>(initialProjectType);
  const [query, setQuery] = React.useState<string>(initialQuery);
  const [majorId, setMajorId] = React.useState<string>(initialMajorId);
  const [skillId, setSkillId] = React.useState<string>(initialSkillId);
  const [role, setRole] = React.useState<string>(initialRole);
  const [onlyMissingSlots, setOnlyMissingSlots] = React.useState<boolean>(
    initialOnlyMissingSlots,
  );

  const buildUrl = React.useCallback(
    (overrides?: {
      projectType?: ProjectType;
      query?: string;
      majorId?: string;
      skillId?: string;
      role?: string;
      onlyMissingSlots?: boolean;
      page?: number;
    }) => {
      const params = new URLSearchParams();
      const nextType = overrides?.projectType ?? projectType;
      const nextQuery = overrides?.query ?? query;
      const nextMajor = overrides?.majorId ?? majorId;
      const nextSkill = overrides?.skillId ?? skillId;
      const nextRole = overrides?.role ?? role;
      const nextMissing = overrides?.onlyMissingSlots ?? onlyMissingSlots;
      const nextPage = overrides?.page ?? 1;

      if (nextType !== "specialized") params.set("type", nextType);
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      if (nextMajor && nextMajor !== "all") params.set("majorId", nextMajor);
      if (nextSkill && nextSkill !== "all") params.set("skillId", nextSkill);
      if (nextRole.trim()) params.set("role", nextRole.trim());
      if (nextMissing) params.set("missing", "1");
      if (nextPage > 1) params.set("page", String(nextPage));

      const qs = params.toString();
      return qs ? `/projects?${qs}` : "/projects";
    },
    [projectType, query, majorId, skillId, role, onlyMissingSlots],
  );

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(buildUrl({ page: 1 }));
  };

  const handleResetFilters = () => {
    setQuery("");
    setMajorId("all");
    setSkillId("all");
    setRole("");
    setOnlyMissingSlots(false);
    router.push(
      projectType === "graduation" ? "/projects?type=graduation" : "/projects",
    );
  };

  const hasActiveFilters =
    Boolean(initialQuery) ||
    initialMajorId !== "all" ||
    initialSkillId !== "all" ||
    Boolean(initialRole) ||
    initialOnlyMissingSlots;

  const renderTabContent = (tabType: ProjectType) => (
    <TabsContent value={tabType} className="space-y-8">
      {isAuthenticated && (
        <section
          aria-labelledby={`heading-recommended-${tabType}`}
          className="space-y-4 rounded-xl border border-[#DBEAFE] bg-[#F8FAFC] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id={`heading-recommended-${tabType}`}
                className="flex items-center gap-2 text-base font-semibold text-[#0F172A]"
              >
                <CheckCircle2
                  className="h-4 w-4 text-[#2563EB]"
                  aria-hidden="true"
                />
                <span>Nhóm phù hợp với bạn</span>
              </h2>
              <p className="text-xs text-[#64748B]">
                Đối chiếu theo kỹ năng trong hồ sơ của bạn (kỹ năng bắt buộc trọng số 2, kỹ năng ưu tiên trọng số 1).
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/profile">Cập nhật kỹ năng</Link>
            </Button>
          </div>

          {recommendedGroups.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-4 text-sm text-[#64748B]">
              Chưa có nhóm{" "}
              {tabType === "specialized"
                ? "đồ án chuyên ngành"
                : "đồ án tốt nghiệp"}{" "}
              nào phù hợp hoặc đang còn chỗ trống theo bộ lọc hiện tại.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {recommendedGroups.map((group) => (
                <ProjectGroupCard key={`rec-${group.id}`} group={group} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#0F172A]">
            {tabType === "specialized"
              ? "Danh sách nhóm Đồ án chuyên ngành"
              : "Danh sách nhóm Đồ án tốt nghiệp"}{" "}
            ({totalGroups})
          </h2>
          <Button asChild size="sm" variant="outline">
            <Link href="/recruitment">Xem bảng tin tìm đồng đội</Link>
          </Button>
        </div>

        {groups.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="Chưa tìm thấy nhóm đồ án phù hợp"
            description={
              hasActiveFilters
                ? "Thử nới lỏng bộ lọc ngành học, kỹ năng hoặc vai trò cần tuyển."
                : "Hãy khởi tạo nhóm đồ án mới để mời các bạn cùng ngành tham gia."
            }
            action={
              hasActiveFilters ? (
                <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                  Xóa bộ lọc
                </Button>
              ) : (
                <Button asChild size="sm">
                  <Link href={`/projects/new?type=${tabType}`}>
                    Tạo nhóm đồ án
                  </Link>
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {groups.map((group) => (
                <ProjectGroupCard key={group.id} group={group} />
              ))}
            </div>
            <Pagination
              page={page}
              pageSize={pageSize}
              totalCount={totalGroups}
              createHref={(nextPage) =>
                buildUrl({ projectType: tabType, page: nextPage })
              }
            />
          </>
        )}
      </section>
    </TabsContent>
  );

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleFilterSubmit}
        className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4"
      >
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên nhóm hoặc đề tài (có/không dấu)..."
              aria-label="Tìm kiếm nhóm đồ án"
              className="pl-9"
            />
          </div>

          <div className="md:col-span-3">
            <NativeSelect
              aria-label="Lọc theo ngành học"
              value={majorId}
              onChange={(e) => setMajorId(e.target.value)}
            >
              <option value="all">Mọi ngành học</option>
              {majors.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="md:col-span-2">
            <NativeSelect
              aria-label="Lọc theo kỹ năng"
              value={skillId}
              onChange={(e) => setSkillId(e.target.value)}
            >
              <option value="all">Mọi kỹ năng</option>
              {skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="md:col-span-2">
            <NativeSelect
              aria-label="Lọc theo vai trò cần tuyển"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="">Mọi vai trò</option>
              {COMMON_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="md:col-span-1">
            <Button type="submit" variant="primary" className="w-full">
              Lọc
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyMissingSlots}
              onChange={(e) => {
                const checked = e.target.checked;
                setOnlyMissingSlots(checked);
                router.push(buildUrl({ onlyMissingSlots: checked, page: 1 }));
              }}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
            />
            <span>Chỉ hiển thị nhóm đang còn thiếu thành viên</span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </form>

      <Tabs
        value={projectType}
        onValueChange={(nextVal) => {
          const nextType: ProjectType =
            nextVal === "graduation" ? "graduation" : "specialized";
          setProjectType(nextType);
          router.push(buildUrl({ projectType: nextType, page: 1 }));
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="specialized">Đồ án chuyên ngành</TabsTrigger>
            <TabsTrigger value="graduation">Đồ án tốt nghiệp</TabsTrigger>
          </TabsList>

          <Button asChild size="sm">
            <Link href={`/projects/new?type=${projectType}`}>
              Tạo nhóm đồ án
            </Link>
          </Button>
        </div>

        {renderTabContent("specialized")}
        {renderTabContent("graduation")}
      </Tabs>
    </div>
  );
}
