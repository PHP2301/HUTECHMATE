"use client";

import * as React from "react";
import Link from "next/link";
import { FilterPanel } from "@/components/shared/filter-panel";
import { useLiveFilters } from "@/components/shared/use-live-filters";
import { FolderKanban, Sparkles } from "lucide-react";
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
  recommended: boolean;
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
  recommended,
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
  const { apply, pending } = useLiveFilters();

  const [projectType, setProjectType] = React.useState<ProjectType>(initialType);
  const [query, setQuery] = React.useState<string>(initialQuery);
  const [majorId, setMajorId] = React.useState<string>(initialMajorId);
  const [skillId, setSkillId] = React.useState<string>(initialSkillId);
  const [role, setRole] = React.useState<string>(initialRole);
  const [onlyMissingSlots, setOnlyMissingSlots] = React.useState<boolean>(initialOnlyMissingSlots);

  const buildUrl = React.useCallback(
    (overrides?: {
      type?: ProjectType;
      recommended?: boolean;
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

      if (overrides?.recommended ?? recommended) params.set("sort", "match");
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
    [projectType, recommended, query, majorId, skillId, role, onlyMissingSlots],
  );

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    apply(buildUrl({ page: 1 }));
  };

  const handleResetFilters = () => {
    setQuery("");
    setMajorId("all");
    setSkillId("all");
    setRole("");
    setOnlyMissingSlots(false);
    apply(projectType === "graduation" ? "/projects?type=graduation" : "/projects");
  };

  const hasActiveFilters =
    recommended ||
    Boolean(initialQuery) ||
    initialMajorId !== "all" ||
    initialSkillId !== "all" ||
    Boolean(initialRole) ||
    initialOnlyMissingSlots;

  const renderGroupList = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-text-primary">
          {projectType === "specialized" ? "Nhóm chuyên ngành" : "Nhóm tốt nghiệp"} ({totalGroups})
        </h2>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={hasActiveFilters ? "Không tìm thấy nhóm phù hợp" : "Chưa có nhóm đồ án nào đang mở"}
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
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {groups.map((group) => (
              <ProjectGroupCard key={group.id} group={group} />
            ))}
          </div>
          <Pagination
            page={page}
            pageSize={pageSize}
            totalCount={totalGroups}
            createHref={(nextPage) => buildUrl({ page: nextPage })}
            onPageChange={(nextPage) => apply(buildUrl({ page: nextPage }))}
            disabled={pending}
          />
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <Tabs
        value={projectType}
        onValueChange={(nextVal) => {
          const nextType: ProjectType = nextVal === "graduation" ? "graduation" : "specialized";
          setProjectType(nextType);
          apply(buildUrl({ type: nextType, page: 1 }));
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="max-sm:[&>button]:px-2 max-sm:[&>button]:text-xs">
            <TabsTrigger value="specialized">Chuyên ngành</TabsTrigger>
            <TabsTrigger value="graduation">Tốt nghiệp</TabsTrigger>
          </TabsList>

          {isAuthenticated ? (
            <Button
              variant={recommended ? "primary" : "outline"}
              size="sm"
              className="max-sm:px-2"
              aria-label="Gợi ý cho tôi"
              aria-pressed={recommended}
              onClick={() => apply(buildUrl({ recommended: !recommended }))}
            >
              <Sparkles className="size-4" aria-hidden />
              <span>
                Gợi ý<span className="hidden sm:inline"> cho tôi</span>
              </span>
            </Button>
          ) : (
            <Link href="/login?next=/projects" className="text-sm font-semibold text-primary">
              Đăng nhập để xem gợi ý
            </Link>
          )}
        </div>

        <div className="mt-4 grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <FilterPanel
            onSubmit={handleFilterSubmit}
            pending={pending}
            active={hasActiveFilters}
            onReset={handleResetFilters}
            label="Tìm kiếm nhóm đồ án"
            placeholder="Tìm nhóm"
            value={query}
            onChange={(value) => {
              setQuery(value);
              apply(buildUrl({ query: value }), true);
            }}
          >
            <div>
              <NativeSelect
                aria-label="Lọc theo ngành học"
                value={majorId}
                onChange={(e) => {
                  setMajorId(e.target.value);
                  apply(buildUrl({ majorId: e.target.value }));
                }}
              >
                <option value="all">Mọi ngành học</option>
                {majors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div>
              <NativeSelect
                aria-label="Lọc theo kỹ năng"
                value={skillId}
                onChange={(e) => {
                  setSkillId(e.target.value);
                  apply(buildUrl({ skillId: e.target.value }));
                }}
              >
                <option value="all">Mọi kỹ năng</option>
                {skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div>
              <Input
                list="recruiting-roles-suggestions"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  apply(buildUrl({ role: e.target.value }), true);
                }}
                maxLength={60}
                placeholder="Vai trò (Frontend…)"
                aria-label="Lọc theo vai trò cần tuyển"
              />
              <datalist id="recruiting-roles-suggestions">
                {COMMON_ROLE_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMissingSlots}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setOnlyMissingSlots(checked);
                  apply(buildUrl({ onlyMissingSlots: checked, page: 1 }));
                }}
                className="h-4 w-4 rounded border-border-strong accent-primary"
              />
              <span>Còn vị trí trống</span>
            </label>
          </FilterPanel>
          <div className="min-w-0 space-y-5">
            {recommended && (
              <p className="text-sm text-text-secondary">
                Ưu tiên nhóm còn chỗ theo{" "}
                <Link href="/profile" className="font-semibold text-primary underline">
                  kỹ năng của bạn
                </Link>
                .
              </p>
            )}

            <TabsContent value="specialized" className="mt-0">
              {renderGroupList()}
            </TabsContent>
            <TabsContent value="graduation" className="mt-0">
              {renderGroupList()}
            </TabsContent>
          </div>
        </div>
      </Tabs>
    </div>
  );
}
