"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorSummary, Field, FieldError, FieldHint, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
      router.push(result.data.redirectTo);
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <ErrorSummary errors={summaryErrors} focusTrigger={focusTrigger} />

      <Card>
        <CardHeader>
          <CardTitle>Thông tin học tập</CardTitle>
          <CardDescription>
            Thông tin này giúp gợi ý đúng nhóm đồ án và môn học theo chương trình của bạn.
          </CardDescription>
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
            <NativeSelect
              id="academicYear"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              error={Boolean(fieldErrors.academicYear?.length)}
            >
              <option value="1">Năm 1</option>
              <option value="2">Năm 2</option>
              <option value="3">Năm 3</option>
              <option value="4">Năm 4</option>
              <option value="5">Năm 5+</option>
            </NativeSelect>
            <FieldError>{fieldErrors.academicYear?.[0]}</FieldError>
          </Field>

          <Field id="preferredRole">
            <FieldLabel required>Vị trí mong muốn trong nhóm</FieldLabel>
            <Input
              id="preferredRole"
              placeholder="Ví dụ: Frontend, Backend, Full-stack, UI/UX..."
              value={preferredRole}
              onChange={(e) => setPreferredRole(e.target.value)}
              error={Boolean(fieldErrors.preferredRole?.length)}
              required
            />
            <FieldError>{fieldErrors.preferredRole?.[0]}</FieldError>
          </Field>

          <Field id="interestedProjectType">
            <FieldLabel required>Loại đồ án quan tâm</FieldLabel>
            <NativeSelect
              id="interestedProjectType"
              value={interestedProjectType}
              onChange={(e) =>
                setInterestedProjectType(e.target.value as "specialized" | "graduation")
              }
            >
              <option value="specialized">Đồ án chuyên ngành</option>
              <option value="graduation">Đồ án tốt nghiệp</option>
            </NativeSelect>
            <FieldError>{fieldErrors.interestedProjectType?.[0]}</FieldError>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Kỹ năng chuyên môn ({selectedSkillIds.length}/20)</CardTitle>
          <CardDescription>
            Chọn từ danh mục chuẩn hóa để hệ thống tính mức độ phù hợp với từng nhóm đồ án.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {selectedSkillsList.length > 0 ? (
            <div className="flex flex-wrap gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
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
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Tìm kỹ năng"
                placeholder="Tìm kỹ năng (React, Python, Figma...)"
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

          <div className="flex flex-wrap gap-2">
            {filteredSkills.map((skill) => {
              const selected = selectedSkillIds.includes(skill.id);
              return (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => toggleSkill(skill.id)}
                  aria-pressed={selected}
                  className={`min-h-9 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    selected
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                      : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                  }`}
                >
                  {skill.name}
                </button>
              );
            })}
          </div>
          {fieldErrors.skillIds?.[0] ? (
            <p className="text-sm text-[#DC2626]">{fieldErrors.skillIds[0]}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Thông tin bổ sung & Riêng tư</CardTitle>
          <CardDescription>
            Email, số điện thoại và mã số sinh viên được giữ riêng tư và không hiển thị công khai.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field id="bio" className="sm:col-span-2">
            <FieldLabel>Giới thiệu ngắn</FieldLabel>
            <Textarea
              id="bio"
              rows={3}
              placeholder="Mô tả ngắn định hướng đồ án, khung giờ rảnh hoặc kinh nghiệm đã làm..."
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

      <div className="flex justify-end gap-3">
        <Button type="submit" loading={isSubmitting}>
          {mode === "onboarding" ? "Hoàn tất hồ sơ" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}
