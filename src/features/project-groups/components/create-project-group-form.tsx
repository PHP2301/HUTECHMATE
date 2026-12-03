"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { SkillTag } from "@/components/shared/skill-tag";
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
  initialType: ProjectType;
  initialMajorId?: string;
  initialCourseId?: string;
}

const PRESET_ROLES = [
  "Frontend",
  "Backend",
  "Fullstack",
  "Mobile",
  "UI/UX",
  "Data/AI",
  "DevOps",
  "QA/Tester",
] as const;

export function CreateProjectGroupForm({
  majors,
  terms,
  skills,
  projectCourses,
  initialType,
  initialMajorId = "",
  initialCourseId = "",
}: CreateProjectGroupFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [projectType, setProjectType] = React.useState<ProjectType>(initialType);
  const [title, setTitle] = React.useState<string>("");
  const [majorId, setMajorId] = React.useState<string>(
    initialMajorId || majors[0]?.id || "",
  );
  const [termId, setTermId] = React.useState<string>(terms[0]?.id ?? "");
  const [courseId, setCourseId] = React.useState<string>(initialCourseId);
  const [summary, setSummary] = React.useState<string>("");
  const [maxMembers, setMaxMembers] = React.useState<string>("4");
  const [recruitmentDeadline, setRecruitmentDeadline] = React.useState<string>("");
  const [recruitingRoles, setRecruitingRoles] = React.useState<string[]>([
    "Frontend",
    "Backend",
  ]);
  const [roleInput, setRoleInput] = React.useState<string>("");
  const [requiredSkillIds, setRequiredSkillIds] = React.useState<string[]>([]);
  const [preferredSkillIds, setPreferredSkillIds] = React.useState<string[]>([]);
  const [skillQuery, setSkillQuery] = React.useState<string>("");

  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>(
    {},
  );
  const [formErrors, setFormErrors] = React.useState<string[]>([]);
  const [submitCount, setSubmitCount] = React.useState<number>(0);
  const [submitting, setSubmitting] = React.useState<boolean>(false);

  const skillById = React.useMemo(() => {
    const map = new Map<string, SkillRow>();
    for (const s of skills) {
      map.set(s.id, s);
    }
    return map;
  }, [skills]);

  const filteredSkills = React.useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q),
    );
  }, [skills, skillQuery]);

  const matchingCourses = React.useMemo(
    () =>
      projectCourses.filter(
        (c) => c.linkedProjectType === null || c.linkedProjectType === projectType,
      ),
    [projectCourses, projectType],
  );

  const handleAddRole = (value: string) => {
    const clean = value.trim();
    if (!clean || recruitingRoles.length >= 10) return;
    if (recruitingRoles.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      setRoleInput("");
      return;
    }
    setRecruitingRoles((prev) => [...prev, clean]);
    setRoleInput("");
  };

  const handleRemoveRole = (roleToRemove: string) => {
    setRecruitingRoles((prev) => prev.filter((r) => r !== roleToRemove));
  };

  const toggleRequiredSkill = (skillId: string) => {
    setRequiredSkillIds((prev) => {
      if (prev.includes(skillId)) {
        return prev.filter((id) => id !== skillId);
      }
      if (prev.length >= 20) return prev;
      return [...prev, skillId];
    });
    setPreferredSkillIds((prev) => prev.filter((id) => id !== skillId));
  };

  const togglePreferredSkill = (skillId: string) => {
    if (requiredSkillIds.includes(skillId)) {
      setRequiredSkillIds((prev) => prev.filter((id) => id !== skillId));
    }
    setPreferredSkillIds((prev) => {
      if (prev.includes(skillId)) {
        return prev.filter((id) => id !== skillId);
      }
      if (prev.length >= 20) return prev;
      return [...prev, skillId];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setFormErrors([]);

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
        requiredSkillIds,
        preferredSkillIds,
      });

      if (!res.ok) {
        setFieldErrors(res.error.fieldErrors ?? {});
        setFormErrors([res.error.message]);
        setSubmitCount((c) => c + 1);
        return;
      }

      toast({
        title: "Đã tạo nhóm đồ án",
        description: "Nhóm của bạn đang chờ Quản trị viên kiểm duyệt trước khi hiển thị công khai.",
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
            Khai báo rõ định hướng đề tài và kỹ năng cần tìm để hệ thống đối chiếu mức độ phù hợp với các sinh viên khác.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field id="projectType">
              <FieldLabel required>Phân loại đồ án</FieldLabel>
              <NativeSelect
                id="projectType"
                value={projectType}
                error={Boolean(fieldErrors.projectType?.length)}
                onChange={(e) => setProjectType(e.target.value as ProjectType)}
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
                {majors.map((major) => (
                  <option key={major.id} value={major.id}>
                    {major.name}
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
                {terms.map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.name}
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
                  <option value="">-- Tự động / Không gắn mã môn --</option>
                  {matchingCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name} ({c.credits} TC)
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
              placeholder="Ví dụ: Nền tảng kết nối học tập UniMate (Next.js & PostgreSQL)"
            />
            <FieldHint>Từ 4 đến 140 ký tự.</FieldHint>
            <FieldError>{fieldErrors.title?.[0]}</FieldError>
          </Field>

          <Field id="summary">
            <FieldLabel required>Mô tả định hướng đề tài &amp; yêu cầu chung</FieldLabel>
            <Textarea
              id="summary"
              value={summary}
              error={Boolean(fieldErrors.summary?.length)}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Mô tả ngắn gọn bài toán, công nghệ dự kiến, tần suất họp nhóm và kỳ vọng với thành viên..."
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
                Vai trò đang cần tuyển (tối đa 10)
              </p>
              <p className="text-xs text-[#64748B]">
                Chọn nhanh hoặc nhập vai trò cụ thể bạn muốn tìm cho nhóm.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_ROLES.map((preset) => {
                const active = recruitingRoles.includes(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      active ? handleRemoveRole(preset) : handleAddRole(preset)
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                        : "border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddRole(roleInput);
                  }
                }}
                placeholder="Nhập vai trò khác rồi bấm Thêm..."
                className="max-w-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleAddRole(roleInput)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Thêm vai trò</span>
              </Button>
            </div>

            {recruitingRoles.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {recruitingRoles.map((role) => (
                  <span
                    key={role}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                  >
                    <span>{role}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRole(role)}
                      aria-label={`Xóa vai trò ${role}`}
                      className="rounded hover:bg-[#E2E8F0] p-0.5 cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-xl border border-[#E2E8F0] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Kỹ năng yêu cầu &amp; ưu tiên
                </p>
                <p className="text-xs text-[#64748B]">
                  Kỹ năng Bắt buộc có trọng số 2, kỹ năng Ưu tiên có trọng số 1 khi tính điểm phù hợp.
                </p>
              </div>
              <Input
                type="search"
                value={skillQuery}
                onChange={(e) => setSkillQuery(e.target.value)}
                placeholder="Lọc nhanh tên kỹ năng..."
                className="w-full sm:w-56"
                aria-label="Lọc kỹ năng"
              />
            </div>

            {(requiredSkillIds.length > 0 || preferredSkillIds.length > 0) && (
              <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                {requiredSkillIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#1D4ED8]">
                      Bắt buộc ({requiredSkillIds.length}):
                    </span>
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
                  </div>
                )}
                {preferredSkillIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#475569]">
                      Ưu tiên ({preferredSkillIds.length}):
                    </span>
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
                )}
              </div>
            )}

            <div className="max-h-64 overflow-y-auto rounded-lg border border-[#E2E8F0] divide-y divide-[#E2E8F0]">
              {filteredSkills.map((skill) => {
                const isReq = requiredSkillIds.includes(skill.id);
                const isPref = preferredSkillIds.includes(skill.id);
                return (
                  <div
                    key={skill.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm bg-[#FFFFFF]"
                  >
                    <div>
                      <span className="font-medium text-[#0F172A]">
                        {skill.name}
                      </span>
                      <span className="ml-2 text-xs text-[#64748B]">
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
