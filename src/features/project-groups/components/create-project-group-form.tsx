"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { SkillTag } from "@/components/shared/skill-tag";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ErrorSummary,
  Field,
  FieldError,
  FieldHint,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { createProjectGroupAction } from "@/features/project-groups/actions";
import { normalizeProjectSkillRequirements } from "@/features/project-groups/schemas";
import type {
  AcademicTermRow,
  MajorRow,
  ProjectType,
  SkillRow,
} from "@/types/database";
import type { CourseListItem } from "@/types/domain";

export interface CreateProjectGroupFormProps {
  majors: MajorRow[];
  terms: AcademicTermRow[];
  skills: SkillRow[];
  projectCourses: CourseListItem[];
  initialProjectType?: ProjectType;
  initialMajorId?: string;
  initialCourseId?: string;
}

const SUGGESTED_ROLES = [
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

export function CreateProjectGroupForm({
  majors,
  terms,
  skills,
  projectCourses,
  initialProjectType = "specialized",
  initialMajorId = "",
  initialCourseId = "",
}: CreateProjectGroupFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [projectType, setProjectType] =
    React.useState<ProjectType>(initialProjectType);
  const [title, setTitle] = React.useState<string>("");
  const [majorId, setMajorId] = React.useState<string>(
    initialMajorId || majors[0]?.id || "",
  );
  const [termId, setTermId] = React.useState<string>(terms[0]?.id ?? "");
  const [courseId, setCourseId] = React.useState<string>(initialCourseId);
  const [maxMembers, setMaxMembers] = React.useState<string>("4");
  const [recruitmentDeadline, setRecruitmentDeadline] =
    React.useState<string>("");
  const [summary, setSummary] = React.useState<string>("");

  const [recruitingRoles, setRecruitingRoles] = React.useState<string[]>([
    "Frontend",
    "Backend",
  ]);
  const [customRole, setCustomRole] = React.useState<string>("");

  const [requiredSkillIds, setRequiredSkillIds] = React.useState<string[]>([]);
  const [preferredSkillIds, setPreferredSkillIds] = React.useState<string[]>([]);
  const [skillFilter, setSkillFilter] = React.useState<string>("");

  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>(
    {},
  );
  const [formErrors, setFormErrors] = React.useState<string[]>([]);
  const [submitCount, setSubmitCount] = React.useState<number>(0);
  const [submitting, setSubmitting] = React.useState<boolean>(false);

  const skillById = React.useMemo(() => {
    const map = new Map<string, SkillRow>();
    for (const skill of skills) {
      map.set(skill.id, skill);
    }
    return map;
  }, [skills]);

  const filteredSkills = React.useMemo(() => {
    const q = skillFilter.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q),
    );
  }, [skills, skillFilter]);

  const matchingCourses = React.useMemo(
    () =>
      projectCourses.filter(
        (c) => c.linkedProjectType === null || c.linkedProjectType === projectType,
      ),
    [projectCourses, projectType],
  );

  const toggleRole = (roleName: string) => {
    const trimmed = roleName.trim();
    if (!trimmed) return;
    setRecruitingRoles((prev) => {
      if (prev.includes(trimmed)) {
        return prev.filter((r) => r !== trimmed);
      }
      if (prev.length >= 10) return prev;
      return [...prev, trimmed];
    });
  };

  const handleAddCustomRole = () => {
    const trimmed = customRole.trim();
    if (!trimmed) return;
    if (!recruitingRoles.includes(trimmed) && recruitingRoles.length < 10) {
      setRecruitingRoles((prev) => [...prev, trimmed]);
    }
    setCustomRole("");
  };

  const toggleRequiredSkill = (id: string) => {
    setRequiredSkillIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((s) => s !== id);
      }
      if (prev.length >= 20) return prev;
      return [...prev, id];
    });
    setPreferredSkillIds((prev) => prev.filter((s) => s !== id));
  };

  const togglePreferredSkill = (id: string) => {
    if (requiredSkillIds.includes(id)) {
      setRequiredSkillIds((prev) => prev.filter((s) => s !== id));
    }
    setPreferredSkillIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((s) => s !== id);
      }
      if (prev.length >= 20) return prev;
      return [...prev, id];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setFormErrors([]);

    const normalizedSkills = normalizeProjectSkillRequirements(
      requiredSkillIds,
      preferredSkillIds,
    );

    try {
      const res = await createProjectGroupAction({
        title,
        projectType,
        majorId,
        termId,
        courseId: courseId || null,
        summary,
        maxMembers: Number(maxMembers),
        recruitingRoles,
        recruitmentDeadline: recruitmentDeadline || null,
        requiredSkillIds: normalizedSkills.requiredSkillIds,
        preferredSkillIds: normalizedSkills.preferredSkillIds,
      });

      if (!res.ok) {
        setFieldErrors(res.error.fieldErrors ?? {});
        setFormErrors([res.error.message]);
        setSubmitCount((c) => c + 1);
        return;
      }

      toast({
        title: "Đã tạo nhóm đồ án thành công",
        description: "Nhóm của bạn đang chờ Quản trị viên duyệt trước khi hiển thị công khai.",
        variant: "success",
      });
      router.push(`/projects/${res.data.groupId}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <ErrorSummary errors={formErrors} focusTrigger={submitCount} />

      <Card>
        <CardHeader>
          <CardTitle>Thông tin nhóm đồ án</CardTitle>
          <CardDescription>
            Bạn sẽ tự động trở thành Trưởng nhóm và phòng chat nhóm sẽ được khởi tạo sẵn. Nhóm mới cần qua kiểm duyệt trước khi hiển thị công khai.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field id="projectType">
              <FieldLabel required>Loại đồ án</FieldLabel>
              <NativeSelect
                id="projectType"
                value={projectType}
                error={Boolean(fieldErrors.projectType?.length)}
                onChange={(e) => {
                  const next = e.target.value as ProjectType;
                  setProjectType(next);
                  setCourseId("");
                }}
              >
                <option value="specialized">Đồ án chuyên ngành (CMP436)</option>
                <option value="graduation">Đồ án tốt nghiệp (CMP497)</option>
              </NativeSelect>
              <FieldError>{fieldErrors.projectType?.[0]}</FieldError>
            </Field>

            <Field id="majorId">
              <FieldLabel required>Ngành học</FieldLabel>
              <NativeSelect
                id="majorId"
                value={majorId}
                error={Boolean(fieldErrors.majorId?.length)}
                onChange={(e) => setMajorId(e.target.value)}
              >
                <option value="">-- Chọn ngành học --</option>
                {majors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </NativeSelect>
              <FieldError>{fieldErrors.majorId?.[0]}</FieldError>
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field id="termId">
              <FieldLabel required>Học kỳ thực hiện</FieldLabel>
              <NativeSelect
                id="termId"
                value={termId}
                error={Boolean(fieldErrors.termId?.length)}
                onChange={(e) => setTermId(e.target.value)}
              >
                <option value="">-- Chọn học kỳ --</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </NativeSelect>
              <FieldError>{fieldErrors.termId?.[0]}</FieldError>
            </Field>

            {matchingCourses.length > 0 && (
              <Field id="courseId">
                <FieldLabel>Học phần liên kết (tùy chọn)</FieldLabel>
                <NativeSelect
                  id="courseId"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                >
                  <option value="">-- Không gắn học phần cụ thể --</option>
                  {matchingCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            )}
          </div>

          <Field id="title">
            <FieldLabel required>Tên nhóm / Tên đề tài dự kiến</FieldLabel>
            <Input
              id="title"
              value={title}
              error={Boolean(fieldErrors.title?.length)}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Hệ thống gợi ý lộ trình học tập UniMate"
            />
            <FieldHint>Từ 4 đến 140 ký tự.</FieldHint>
            <FieldError>{fieldErrors.title?.[0]}</FieldError>
          </Field>

          <Field id="summary">
            <FieldLabel required>Tóm tắt định hướng đề tài &amp; yêu cầu chung</FieldLabel>
            <Textarea
              id="summary"
              value={summary}
              error={Boolean(fieldErrors.summary?.length)}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Mô tả bài toán dự kiến, công nghệ sử dụng, tiến độ mong muốn và tiêu chí phối hợp giữa các thành viên..."
            />
            <FieldHint>Từ 10 đến 1200 ký tự.</FieldHint>
            <FieldError>{fieldErrors.summary?.[0]}</FieldError>
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field id="maxMembers">
              <FieldLabel required>Số thành viên tối đa (bao gồm trưởng nhóm)</FieldLabel>
              <Input
                id="maxMembers"
                type="number"
                min={2}
                max={10}
                value={maxMembers}
                error={Boolean(fieldErrors.maxMembers?.length)}
                onChange={(e) => setMaxMembers(e.target.value)}
              />
              <FieldHint>Từ 2 đến 10 thành viên.</FieldHint>
              <FieldError>{fieldErrors.maxMembers?.[0]}</FieldError>
            </Field>

            <Field id="recruitmentDeadline">
              <FieldLabel>Hạn nhận thành viên (tùy chọn)</FieldLabel>
              <Input
                id="recruitmentDeadline"
                type="date"
                value={recruitmentDeadline}
                error={Boolean(fieldErrors.recruitmentDeadline?.length)}
                onChange={(e) => setRecruitmentDeadline(e.target.value)}
              />
              <FieldError>{fieldErrors.recruitmentDeadline?.[0]}</FieldError>
            </Field>
          </div>

          <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-4">
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">
                Vai trò đang tuyển (tối đa 10)
              </p>
              <p className="text-xs text-[#64748B]">
                Chọn nhanh hoặc nhập vai trò nhóm bạn đang thiếu.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {SUGGESTED_ROLES.map((roleItem) => {
                const active = recruitingRoles.includes(roleItem);
                return (
                  <button
                    key={roleItem}
                    type="button"
                    onClick={() => toggleRole(roleItem)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                        : "border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {roleItem}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomRole();
                  }
                }}
                placeholder="Thêm vai trò khác (ví dụ: Embedded, Tester)..."
                aria-label="Thêm vai trò tùy chỉnh"
                className="max-w-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCustomRole}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Thêm vai trò</span>
              </Button>
            </div>

            {recruitingRoles.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {recruitingRoles.map((roleItem) => (
                  <Badge key={roleItem} variant="primary" className="gap-1">
                    <span>{roleItem}</span>
                    <button
                      type="button"
                      onClick={() => toggleRole(roleItem)}
                      aria-label={`Xóa vai trò ${roleItem}`}
                      className="rounded hover:bg-[#BFDBFE]/60 cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-xl border border-[#E2E8F0] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Kỹ năng yêu cầu (Bắt buộc = trọng số 2, Ưu tiên = trọng số 1)
                </p>
                <p className="text-xs text-[#64748B]">
                  Dùng để tính điểm phù hợp kỹ năng minh bạch cho ứng viên. Nếu không chọn kỹ năng nào, hệ thống hiển thị &quot;Chưa đủ dữ liệu&quot;.
                </p>
              </div>
              <Input
                type="search"
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
                placeholder="Lọc nhanh kỹ năng..."
                aria-label="Lọc danh sách kỹ năng"
                className="w-full sm:w-56"
              />
            </div>

            {(requiredSkillIds.length > 0 || preferredSkillIds.length > 0) && (
              <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs font-semibold text-[#0F172A]">
                  Đã chọn ({requiredSkillIds.length} bắt buộc,{" "}
                  {preferredSkillIds.length} ưu tiên):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {requiredSkillIds.map((id) => {
                    const s = skillById.get(id);
                    if (!s) return null;
                    return (
                      <SkillTag
                        key={`req-${id}`}
                        name={s.name}
                        level="required"
                        onRemove={() => toggleRequiredSkill(id)}
                      />
                    );
                  })}
                  {preferredSkillIds.map((id) => {
                    const s = skillById.get(id);
                    if (!s) return null;
                    return (
                      <SkillTag
                        key={`pref-${id}`}
                        name={s.name}
                        level="preferred"
                        onRemove={() => togglePreferredSkill(id)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            <div className="max-h-64 overflow-y-auto rounded-lg border border-[#E2E8F0] divide-y divide-[#E2E8F0]">
              {filteredSkills.map((skill) => {
                const isReq = requiredSkillIds.includes(skill.id);
                const isPref = preferredSkillIds.includes(skill.id);
                return (
                  <div
                    key={skill.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[#0F172A]">
                        {skill.name}
                      </span>
                      <span className="text-xs text-[#64748B]">
                        {skill.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={isReq ? "primary" : "outline"}
                        onClick={() => toggleRequiredSkill(skill.id)}
                      >
                        Bắt buộc
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={isPref ? "secondary" : "outline"}
                        onClick={() => togglePreferredSkill(skill.id)}
                      >
                        Ưu tiên
                      </Button>
                    </div>
                  </div>
                );
              })}
              {filteredSkills.length === 0 && (
                <p className="p-4 text-center text-xs text-[#64748B]">
                  Không tìm thấy kỹ năng khớp từ khóa.
                </p>
              )}
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
          <Button asChild variant="outline">
            <Link href={`/projects?type=${projectType}`}>Hủy</Link>
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            Khởi tạo nhóm đồ án
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
