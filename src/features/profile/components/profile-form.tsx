"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Save, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorSummary, Field, FieldError, FieldHint, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { SkillTag } from "@/components/shared/skill-tag";
import { saveProfileAction } from "@/features/profile/actions";
import type { ProfileReferenceData, FullUserProfile } from "@/features/profile/queries";
import { matchesVietnameseQuery } from "@/lib/security/vietnamese";
import type { SkillCategory } from "@/types/database";

interface ProfileFormProps {
  mode: "onboarding" | "edit";
  referenceData: ProfileReferenceData;
  initialProfile: FullUserProfile;
  fallbackDisplayName: string;
}

const SKILL_CATEGORIES: SkillCategory[] = [
  "Frontend",
  "Backend",
  "Mobile",
  "Data",
  "AI",
  "Game",
  "UI/UX",
  "DevOps",
  "Other",
];

const ACADEMIC_YEAR_OPTIONS = [
  { value: "1", label: "Năm 1" },
  { value: "2", label: "Năm 2" },
  { value: "3", label: "Năm 3" },
  { value: "4", label: "Năm 4" },
] as const;

const PREFERRED_ROLE_OPTIONS = [
  { value: "Frontend", label: "Frontend", description: "Giao diện web, React/Next.js" },
  { value: "Backend", label: "Backend", description: "API, cơ sở dữ liệu, máy chủ" },
  { value: "Mobile", label: "Mobile", description: "Ứng dụng iOS, Android, Flutter" },
  { value: "AI/ML", label: "AI/ML", description: "Dữ liệu, học máy, mô hình AI" },
  { value: "UI/UX", label: "UI/UX", description: "Thiết kế giao diện & trải nghiệm" },
  { value: "Tester", label: "Tester", description: "Kiểm thử & đảm bảo chất lượng" },
] as const;

type ProjectInterestOption = "specialized" | "graduation";

const PROJECT_TYPE_OPTIONS: Array<{
  value: ProjectInterestOption;
  label: string;
  description: string;
}> = [
  {
    value: "specialized",
    label: "Đồ án chuyên ngành",
    description: "Đồ án chuyên ngành theo học phần",
  },
  {
    value: "graduation",
    label: "Đồ án tốt nghiệp",
    description: "Khóa luận & đồ án cuối khóa",
  },
];

export function ProfileForm({
  mode,
  referenceData,
  initialProfile,
  fallbackDisplayName,
}: ProfileFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const defaultUni =
    initialProfile.profile?.university_id ?? referenceData.universities[0]?.id ?? "";
  const defaultFaculty =
    initialProfile.profile?.faculty_id ??
    referenceData.faculties.find((f) => f.university_id === defaultUni)?.id ??
    "";
  const defaultMajor =
    initialProfile.profile?.major_id ??
    referenceData.majors.find((m) => m.faculty_id === defaultFaculty)?.id ??
    "";

  const [displayName, setDisplayName] = useState(
    initialProfile.profile?.display_name ?? fallbackDisplayName,
  );
  const [universityId, setUniversityId] = useState(defaultUni);
  const [facultyId, setFacultyId] = useState(defaultFaculty);
  const [majorId, setMajorId] = useState(defaultMajor);
  const [academicYear, setAcademicYear] = useState(
    String(initialProfile.profile?.academic_year ?? 3),
  );
  const [preferredRole, setPreferredRole] = useState(
    initialProfile.profile?.preferred_role ?? "",
  );
  const [interestedProjectType, setInterestedProjectType] = useState<
    "specialized" | "graduation"
  >(initialProfile.profile?.interested_project_type ?? "specialized");
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>(
    initialProfile.selectedSkillIds,
  );
  const [bio, setBio] = useState(initialProfile.profile?.bio ?? "");
  const [githubUrl, setGithubUrl] = useState(initialProfile.profile?.github_url ?? "");
  const [portfolioUrl, setPortfolioUrl] = useState(
    initialProfile.profile?.portfolio_url ?? "",
  );
  const [studentCode, setStudentCode] = useState(
    initialProfile.privateInfo?.studentCode ?? "",
  );
  const [phone, setPhone] = useState(initialProfile.privateInfo?.phone ?? "");

  const [skillQuery, setSkillQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const filteredFaculties = useMemo(
    () => referenceData.faculties.filter((f) => f.university_id === universityId),
    [referenceData.faculties, universityId],
  );

  const filteredMajors = useMemo(
    () => referenceData.majors.filter((m) => m.faculty_id === facultyId),
    [referenceData.majors, facultyId],
  );

  const filteredSkills = useMemo(() => {
    return referenceData.skills.filter((skill) => {
      if (activeCategory !== "ALL" && skill.category !== activeCategory) {
        return false;
      }
      return matchesVietnameseQuery(`${skill.name} ${skill.category}`, skillQuery);
    });
  }, [referenceData.skills, activeCategory, skillQuery]);

  const selectedSkillsList = useMemo(
    () => referenceData.skills.filter((s) => selectedSkillIds.includes(s.id)),
    [referenceData.skills, selectedSkillIds],
  );

  function toggleSkill(skillId: string) {
    setSelectedSkillIds((prev) => {
      if (prev.includes(skillId)) {
        return prev.filter((id) => id !== skillId);
      }
      if (prev.length >= 20) {
        toast({
          title: "Đã đạt giới hạn kỹ năng",
          description: "Mỗi hồ sơ chọn tối đa 20 kỹ năng.",
          variant: "warning",
        });
        return prev;
      }
      return [...prev, skillId];
    });
  }

  function handleUniversityChange(nextUniId: string) {
    setUniversityId(nextUniId);
    const firstFaculty = referenceData.faculties.find((f) => f.university_id === nextUniId);
    const nextFacId = firstFaculty?.id ?? "";
    setFacultyId(nextFacId);
    const firstMajor = referenceData.majors.find((m) => m.faculty_id === nextFacId);
    setMajorId(firstMajor?.id ?? "");
  }

  function handleFacultyChange(nextFacId: string) {
    setFacultyId(nextFacId);
    const firstMajor = referenceData.majors.find((m) => m.faculty_id === nextFacId);
    setMajorId(firstMajor?.id ?? "");
  }

  function handleResetForm() {
    setDisplayName(initialProfile.profile?.display_name ?? fallbackDisplayName);
    setUniversityId(defaultUni);
    setFacultyId(defaultFaculty);
    setMajorId(defaultMajor);
    setAcademicYear(String(initialProfile.profile?.academic_year ?? 3));
    setPreferredRole(initialProfile.profile?.preferred_role ?? "");
    const initialProjectType =
      initialProfile.profile?.interested_project_type ?? "specialized";
    setInterestedProjectType(initialProjectType);
    setSelectedSkillIds(initialProfile.selectedSkillIds);
    setBio(initialProfile.profile?.bio ?? "");
    setGithubUrl(initialProfile.profile?.github_url ?? "");
    setPortfolioUrl(initialProfile.profile?.portfolio_url ?? "");
    setStudentCode(initialProfile.privateInfo?.studentCode ?? "");
    setPhone(initialProfile.privateInfo?.phone ?? "");
    setFieldErrors({});
    setFormError(null);
  }

  const isSkillLimitReached = selectedSkillIds.length >= 20;

  const summaryErrors = [
    ...(formError ? [{ message: formError }] : []),
    ...Object.entries(fieldErrors).flatMap(([field, msgs]) =>
      msgs.map((message) => ({ field, message })),
    ),
  ];

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const result = await saveProfileAction(
        {
          displayName,
          universityId,
          facultyId,
          majorId,
          academicYear: Number(academicYear),
          preferredRole,
          interestedProjectType,
          skillIds: selectedSkillIds,
          bio,
          githubUrl,
          portfolioUrl,
          studentCode,
          phone,
        },
        { completeOnboarding: mode === "onboarding" },
      );

      if (!result.ok) {
        setFormError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        setFocusTrigger((n) => n + 1);
        return;
      }

      toast({
        title: mode === "onboarding" ? "Đã hoàn thiện hồ sơ" : "Đã cập nhật hồ sơ",
        description: "Thông tin kỹ năng đã được lưu để gợi ý nhóm phù hợp.",
        variant: "success",
      });
      if (mode === "onboarding") router.replace(result.data.redirectTo);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="min-w-0 space-y-6" noValidate>
      <ErrorSummary errors={summaryErrors} focusTrigger={focusTrigger} />

      <div className={mode === "onboarding" ? "grid items-start gap-4 xl:grid-cols-2" : "space-y-6"}>
        <Card id={mode === "edit" ? "profile-academic" : undefined} className="scroll-mt-24">
          <CardHeader>
            <CardTitle className="text-lg">Thông tin học tập</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field id="displayName" className="sm:col-span-2">
              <FieldLabel required>Tên hiển thị</FieldLabel>
              <Input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                error={Boolean(fieldErrors.displayName?.length)}
                required
              />
              <FieldError>{fieldErrors.displayName?.[0]}</FieldError>
            </Field>

            <Field id="universityId">
              <FieldLabel required>Trường đại học</FieldLabel>
              <NativeSelect
                id="universityId"
                value={universityId}
                onChange={(e) => handleUniversityChange(e.target.value)}
                error={Boolean(fieldErrors.universityId?.length)}
              >
                {referenceData.universities.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.short_name} — {u.name}
                  </option>
                ))}
              </NativeSelect>
              <FieldError>{fieldErrors.universityId?.[0]}</FieldError>
            </Field>

            <Field id="facultyId">
              <FieldLabel required>Khoa / Viện</FieldLabel>
              <NativeSelect
                id="facultyId"
                value={facultyId}
                onChange={(e) => handleFacultyChange(e.target.value)}
                error={Boolean(fieldErrors.facultyId?.length)}
              >
                {filteredFaculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </NativeSelect>
              <FieldError>{fieldErrors.facultyId?.[0]}</FieldError>
            </Field>

            <Field id="majorId">
              <FieldLabel required>Ngành học</FieldLabel>
              <NativeSelect
                id="majorId"
                value={majorId}
                onChange={(e) => setMajorId(e.target.value)}
                error={Boolean(fieldErrors.majorId?.length)}
              >
                {filteredMajors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.code})
                  </option>
                ))}
              </NativeSelect>
              <FieldError>{fieldErrors.majorId?.[0]}</FieldError>
            </Field>

            <Field id="academicYear">
              <FieldLabel required>Năm học hiện tại</FieldLabel>
              <div
                role="group"
                aria-label="Năm học hiện tại"
                className="grid grid-cols-4 rounded-lg border border-border bg-surface divide-x divide-border"
              >
                {ACADEMIC_YEAR_OPTIONS.map((option) => {
                  const selected = academicYear === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setAcademicYear(option.value)}
                      aria-pressed={selected}
                      className={`min-h-10 px-1 py-2 text-xs font-medium first:rounded-l-lg last:rounded-r-lg sm:text-sm transition-colors duration-150 cursor-pointer motion-safe:active:scale-[0.98] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        selected
                          ? "bg-primary text-on-primary"
                          : "bg-surface text-text-primary hover:bg-bg"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              <FieldError>{fieldErrors.academicYear?.[0]}</FieldError>
            </Field>

            <Field id="preferredRole" className="sm:col-span-2">
              <FieldLabel required>Vị trí mong muốn trong nhóm</FieldLabel>
              <div
                role="group"
                aria-label="Vị trí mong muốn trong nhóm"
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
              >
                {PREFERRED_ROLE_OPTIONS.map((role) => {
                  const selected =
                    preferredRole.trim().toLowerCase() === role.value.toLowerCase();
                  return (
                    <button
                      key={role.value}
                      type="button"
                      onClick={() => setPreferredRole(role.value)}
                      aria-pressed={selected}
                      className={`flex flex-col items-start gap-0.5 rounded-lg border p-3 text-left transition-colors duration-150 cursor-pointer motion-safe:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        selected
                          ? "border-primary bg-primary-container text-primary-hover"
                          : "border-border bg-surface text-text-primary hover:border-border-strong hover:bg-bg"
                      }`}
                    >
                      <span className="text-sm font-semibold">{role.label}</span>
                      {mode === "edit" && <span className="text-xs text-text-secondary">{role.description}</span>}
                    </button>
                  );
                })}
              </div>
              <FieldError>{fieldErrors.preferredRole?.[0]}</FieldError>
            </Field>

            <Field id="interestedProjectType" className="sm:col-span-2">
              <FieldLabel required>Loại đồ án quan tâm</FieldLabel>
              <div
                role="group"
                aria-label="Loại đồ án quan tâm"
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              >
                {PROJECT_TYPE_OPTIONS.map((option) => {
                  const selected = interestedProjectType === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setInterestedProjectType(option.value)}
                      aria-pressed={selected}
                      className={`flex flex-col items-start gap-0.5 rounded-lg border p-3 text-left transition-colors duration-150 cursor-pointer motion-safe:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        selected
                          ? "border-primary bg-primary-container text-primary-hover"
                          : "border-border bg-surface text-text-primary hover:border-border-strong hover:bg-bg"
                      }`}
                    >
                      <span className="text-sm font-semibold">{option.label}</span>
                      {mode === "edit" && <span className="text-xs text-text-secondary">{option.description}</span>}
                    </button>
                  );
                })}
              </div>
              <FieldError>{fieldErrors.interestedProjectType?.[0]}</FieldError>
            </Field>
          </CardContent>
        </Card>

        <Card id={mode === "edit" ? "profile-skills" : undefined} className="scroll-mt-24">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-lg tabular-nums">
                Kỹ năng chuyên môn ({selectedSkillIds.length}/20)
              </CardTitle>
              <Progress
                value={selectedSkillIds.length}
                max={20}
                variant="primary"
                aria-label={`Đã chọn ${selectedSkillIds.length} trên 20 kỹ năng`}
                className="h-2 w-28 sm:w-36"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedSkillsList.length > 0 ? (
              <div className="flex flex-wrap gap-2 rounded-lg border border-border bg-bg p-3">
                {selectedSkillsList.map((skill) => (
                  <SkillTag
                    key={skill.id}
                    name={skill.name}
                    matched
                    onRemove={() => toggleSkill(skill.id)}
                  />
                ))}
              </div>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-secondary"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Tìm kỹ năng"
                  placeholder="Tìm kỹ năng"
                  value={skillQuery}
                  onChange={(e) => setSkillQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <NativeSelect
                aria-label="Lọc theo nhóm kỹ năng"
                value={activeCategory}
                onChange={(e) => setActiveCategory(e.target.value)}
                className="sm:w-48"
              >
                <option value="ALL">Tất cả nhóm kỹ năng</option>
                {SKILL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {filteredSkills.length === 0 && (
              <p role="status" className="rounded-lg bg-bg p-3 text-sm text-text-secondary">
                Không có kỹ năng phù hợp với bộ lọc hiện tại.
              </p>
            )}
            <div className={mode === "onboarding" ? "flex max-h-64 flex-wrap content-start gap-2 overflow-y-auto p-1" : "flex flex-wrap gap-2"}>
              {filteredSkills.map((skill) => {
                const selected = selectedSkillIds.includes(skill.id);
                const disabled = !selected && isSkillLimitReached;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => toggleSkill(skill.id)}
                    disabled={disabled}
                    aria-pressed={selected}
                    className={`inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-all duration-150 cursor-pointer motion-safe:active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45 ${
                      selected
                        ? "border-primary bg-primary-container text-primary-hover"
                        : "border-border bg-surface text-text-primary hover:border-border-strong hover:bg-bg"
                    }`}
                  >
                    {selected ? (
                      <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 shrink-0 text-text-secondary" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>{skill.name}</span>
                    {selected ? (
                      <X className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    ) : null}
                  </button>
                );
              })}
            </div>
            {fieldErrors.skillIds?.[0] ? (
              <p className="text-sm text-error">{fieldErrors.skillIds[0]}</p>
            ) : null}
          </CardContent>
        </Card>

        <Card id={mode === "edit" ? "profile-details" : undefined} className={mode === "onboarding" ? "xl:col-span-2" : "scroll-mt-24"}>
          <CardHeader>
            <CardTitle className="text-lg">Giới thiệu và riêng tư</CardTitle>
            <CardDescription>
              Email, số điện thoại và mã sinh viên được giữ riêng tư.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field id="bio" className="sm:col-span-2">
              <FieldLabel>Giới thiệu</FieldLabel>
              <Textarea
                id="bio"
                rows={3}
                placeholder="Định hướng, kinh nghiệm hoặc lịch rảnh"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                error={Boolean(fieldErrors.bio?.length)}
              />
              <FieldError>{fieldErrors.bio?.[0]}</FieldError>
            </Field>

            <Field id="githubUrl">
              <FieldLabel>GitHub (tùy chọn)</FieldLabel>
              <Input
                id="githubUrl"
                type="url"
                placeholder="https://github.com/username"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                error={Boolean(fieldErrors.githubUrl?.length)}
              />
              <FieldError>{fieldErrors.githubUrl?.[0]}</FieldError>
            </Field>

            <Field id="portfolioUrl">
              <FieldLabel>Portfolio (tùy chọn)</FieldLabel>
              <Input
                id="portfolioUrl"
                type="url"
                placeholder="https://portfolio.example.com"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                error={Boolean(fieldErrors.portfolioUrl?.length)}
              />
              <FieldError>{fieldErrors.portfolioUrl?.[0]}</FieldError>
            </Field>

            <Field id="studentCode">
              <FieldLabel>Mã số sinh viên (riêng tư, tùy chọn)</FieldLabel>
              <Input
                id="studentCode"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                error={Boolean(fieldErrors.studentCode?.length)}
              />
              <FieldHint>Không công khai trên hồ sơ tìm nhóm.</FieldHint>
              <FieldError>{fieldErrors.studentCode?.[0]}</FieldError>
            </Field>

            <Field id="phone">
              <FieldLabel>Số điện thoại (riêng tư, tùy chọn)</FieldLabel>
              <Input
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={Boolean(fieldErrors.phone?.length)}
              />
              <FieldHint>Chỉ lưu cho mục đích liên hệ cá nhân khi cần.</FieldHint>
              <FieldError>{fieldErrors.phone?.[0]}</FieldError>
            </Field>
          </CardContent>
        </Card>
      </div>

      <div className={`flex flex-wrap items-center justify-end gap-3 rounded-xl border border-border bg-surface px-4 py-3 ${mode === "edit" ? "sticky bottom-3 z-20 shadow-sm" : ""}`}>
        <Button
          type="button"
          variant="outline"
          onClick={handleResetForm}
          disabled={isSubmitting}
        >
          Hoàn tác
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {!isSubmitting && <Save aria-hidden="true" className="size-4" />}
          {mode === "onboarding" ? "Hoàn tất hồ sơ" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}
