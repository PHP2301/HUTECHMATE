"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderKanban, Search, SlidersHorizontal } from "lucide-react";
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
  initialType: ProjectType;
  initialQuery: string;
  initialMajorId: string;
  initialSkillId: string;
  initialRole: string;
  initialOnlyMissingSlots: boolean;
  isAuthenticated: boolean;
}

const COMMON_ROLE_SUGGESTIONS = [
  "Frontend",
  "Backend",
  "Fullstack",
  "Mobile",
  "UI/UX",
  "Data/AI",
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
  initialType,
  initialQuery,
  initialMajorId,
  initialSkillId,
  initialRole,
  initialOnlyMissingSlots,
  isAuthenticated,
}: ProjectsBrowserProps) {
  const router = useRouter();

  const [projectType, setProjectType] = React.useState<ProjectType>(initialType);
  const [query, setQuery] = React.useState<string>(initialQuery);
  const [majorId, setMajorId] = React.useState<string>(initialMajorId);
  const [skillId, setSkillId] = React.useState<string>(initialSkillId);
  const [role, setRole] = React.useState<string>(initialRole);
  const [onlyMissingSlots, setOnlyMissingSlots] = React.useState<boolean>(
    initialOnlyMissingSlots,
  );

  const buildUrl = React.useCallback(
    (overrides?: {
      type?: ProjectType;
      query?: string;
      majorId?: string;
      skillId?: string;
      role?: string;
      onlyMissingSlots?: boolean;
      page?: number;
    }) => {
      const params = new URLSearchParams();
      const nextType = overrides?.type ?? projectType;
      const nextQuery = overrides?.query ?? query;
      const nextMajorId = overrides?.majorId ?? majorId;
      const nextSkillId = overrides?.skillId ?? skillId;
      const nextRole = overrides?.role ?? role;
      const nextMissing = overrides?.onlyMissingSlots ?? onlyMissingSlots;
      const nextPage = overrides?.page ?? 1;

      if (nextType !== "specialized") params.set("type", nextType);
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      if (nextMajorId && nextMajorId !== "all") params.set("majorId", nextMajorId);
      if (nextSkillId && nextSkillId !== "all") params.set("skillId", nextSkillId);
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

  const renderGroupList = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#1F1219]">
          {projectType === "specialized"
            ? "Danh sách nhóm Đồ án chuyên ngành"
            : "Danh sách nhóm Đồ án tốt nghiệp"}{" "}
          ({totalGroups})
        </h2>
        <Button asChild size="sm" variant="primary">
          <Link href={`/projects/new?type=${projectType}`}>Tạo nhóm đồ án</Link>
        </Button>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={
            hasActiveFilters
              ? "Không tìm thấy nhóm đồ án phù hợp bộ lọc"
              : "Chưa có nhóm đồ án nào đang mở"
          }
          description={
            hasActiveFilters
              ? "Thử thay đổi ngành, kỹ năng, vai trò cần tuyển hoặc bỏ bớt điều kiện lọc."
              : "Hãy khởi tạo nhóm đồ án mới để kết nối với các sinh viên có kỹ năng phù hợp."
          }
          action={
            hasActiveFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                Đặt lại bộ lọc
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link href={`/projects/new?type=${projectType}`}>Tạo nhóm đồ án</Link>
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
            createHref={(nextPage) => buildUrl({ page: nextPage })}
          />
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <Tabs
        value={projectType}
        onValueChange={(nextVal) => {
          const nextType: ProjectType =
            nextVal === "graduation" ? "graduation" : "specialized";
          setProjectType(nextType);
          router.push(buildUrl({ type: nextType, page: 1 }));
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="specialized">Đồ án chuyên ngành</TabsTrigger>
            <TabsTrigger value="graduation">Đồ án tốt nghiệp</TabsTrigger>
          </TabsList>

          <Button asChild variant="outline" size="sm">
            <Link href="/recruitment">Bảng tin tìm đồng đội</Link>
          </Button>
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="mt-4 rounded-xl border border-[#F3DCE6] bg-[#FFFFFF] p-4"
        >
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B65]"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên nhóm hoặc định hướng đề tài..."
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
              <Input
                list="recruiting-roles-suggestions"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Vai trò (Frontend...)"
                aria-label="Lọc theo vai trò cần tuyển"
              />
              <datalist id="recruiting-roles-suggestions">
                {COMMON_ROLE_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="md:col-span-1">
              <Button type="submit" variant="primary" className="w-full">
                Lọc
              </Button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3DCE6] pt-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1219] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMissingSlots}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setOnlyMissingSlots(checked);
                  router.push(buildUrl({ onlyMissingSlots: checked, page: 1 }));
                }}
                className="h-4 w-4 rounded border-[#E5C7D5] accent-[#BE185D]"
              />
              <span>Chỉ hiện nhóm còn vị trí trống</span>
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

        {isAuthenticated && (
          <section
            aria-labelledby="heading-suitable-groups"
            className="mt-6 space-y-3 rounded-xl border border-[#F3DCE6] bg-[#FDF2F8]/60 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <SlidersHorizontal
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#BE185D]"
                  aria-hidden="true"
                />
                <div>
                  <h2
                    id="heading-suitable-groups"
                    className="text-base font-semibold text-[#1F1219]"
                  >
                    Nhóm phù hợp với bạn
                  </h2>
                  <p className="text-xs text-[#6B5B65]">
                    Đối chiếu trực tiếp từ kỹ năng hồ sơ của bạn (kỹ năng bắt buộc trọng số 2, ưu tiên trọng số 1).
                  </p>
                </div>
              </div>
              <Link
                href="/profile"
                className="text-xs font-medium text-[#BE185D] hover:underline"
              >
                Cập nhật kỹ năng hồ sơ
              </Link>
            </div>

            {recommendedGroups.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {recommendedGroups.map((group) => (
                  <ProjectGroupCard key={`rec-${group.id}`} group={group} />
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-[#F3DCE6] bg-[#FFFFFF] px-4 py-3 text-xs text-[#6B5B65]">
                Chưa có nhóm đồ án đang tuyển phù hợp với bộ lọc hiện tại hoặc bạn đã tham gia các nhóm liên quan. Hãy cập nhật thêm kỹ năng trong hồ sơ cá nhân để nhận đối chiếu chính xác hơn.
              </p>
            )}
          </section>
        )}

        <TabsContent value="specialized" className="mt-6">
          {renderGroupList()}
        </TabsContent>
        <TabsContent value="graduation" className="mt-6">
          {renderGroupList()}
        </TabsContent>
      </Tabs>
    </div>
  );
}
