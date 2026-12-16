"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
import { createStudyGroupAction } from "@/features/study-groups/actions";
import { evaluateStudyGroupCourseEligibility } from "@/features/study-groups/schemas";
import type { AcademicTermRow, StudyDemandReason } from "@/types/database";
import type { CourseListItem } from "@/types/domain";

export interface CreateStudyGroupFormProps {
  courses: CourseListItem[];
  terms: AcademicTermRow[];
  initialCourseId?: string;
}

export function CreateStudyGroupForm({
  courses,
  terms,
  initialCourseId = "",
}: CreateStudyGroupFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [courseId, setCourseId] = React.useState<string>(initialCourseId);
  const [termId, setTermId] = React.useState<string>(terms[0]?.id ?? "");
  const [title, setTitle] = React.useState<string>("");
  const [demandReason, setDemandReason] =
    React.useState<StudyDemandReason>("accelerate");
  const [targetSize, setTargetSize] = React.useState<string>("20");
  const [maxSize, setMaxSize] = React.useState<string>("40");
  const [description, setDescription] = React.useState<string>("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>(
    {},
  );
  const [formErrors, setFormErrors] = React.useState<string[]>([]);
  const [submitCount, setSubmitCount] = React.useState<number>(0);
  const [submitting, setSubmitting] = React.useState<boolean>(false);

  const selectedCourse = courses.find((c) => c.id === courseId) ?? null;
  const eligibility = selectedCourse
    ? evaluateStudyGroupCourseEligibility({
        code: selectedCourse.code,
        name: selectedCourse.name,
        isActive: true,
        allowStudyGroup: selectedCourse.allowStudyGroup,
        linkedProjectType: selectedCourse.linkedProjectType,
      })
    : null;

  if (courses.length === 0) {
    return (
      <EmptyState
        title="Chưa có học phần trong danh mục"
        description="Hệ thống hiện chưa có học phần nào được nhập. Vui lòng quay lại sau khi Quản trị viên hoàn tất import danh mục học phần."
        actionLabel="Quay lại Danh mục"
        actionHref="/courses"
      />
    );
  }

  const handleCourseChange = (nextCourseId: string) => {
    setCourseId(nextCourseId);
    const chosen = courses.find((c) => c.id === nextCourseId);
    if (chosen && chosen.linkedProjectType) {
      toast({
        title: `Học phần ${chosen.code} thuộc phân hệ Đồ án`,
        description: "Đang chuyển hướng bạn sang trang tạo nhóm đồ án phù hợp.",
        variant: "warning",
      });
      router.push(`/projects/new?type=${chosen.linkedProjectType}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setFormErrors([]);

    try {
      const res = await createStudyGroupAction({
        courseId,
        termId,
        title,
        demandReason,
        targetSize: Number(targetSize),
        maxSize: Number(maxSize),
        description,
      });

      if (!res.ok) {
        const redirectTarget = res.error.fieldErrors?.redirectTo?.[0];
        if (res.error.code === "CONFLICT" && redirectTarget) {
          toast({
            title: "Chuyển sang phân hệ Đồ án",
            description: res.error.message,
            variant: "warning",
          });
          router.push(redirectTarget);
          return;
        }
        setFieldErrors(res.error.fieldErrors ?? {});
        setFormErrors([res.error.message]);
        setSubmitCount((c) => c + 1);
        return;
      }

      toast({
        title: "Đã tạo nhóm học vượt",
        description: "Nhóm của bạn đang chờ Quản trị viên kiểm duyệt.",
        variant: "success",
      });
      router.push(`/study-groups/${res.data.groupId}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <ErrorSummary errors={formErrors} focusTrigger={submitCount} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
        <Card>
          <CardHeader><CardTitle>Học phần và nhu cầu</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Field id="courseId">
                <FieldLabel required>Học phần</FieldLabel>
                <NativeSelect
                  id="courseId"
                  value={courseId}
                  error={Boolean(fieldErrors.courseId?.length)}
                  onChange={(e) => handleCourseChange(e.target.value)}
                >
                  <option value="">-- Chọn học phần --</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code} — {course.name} ({course.credits} TC)
                      {!course.allowStudyGroup ? " [Không mở học vượt]" : ""}
                    </option>
                  ))}
                </NativeSelect>
                <FieldError>{fieldErrors.courseId?.[0]}</FieldError>
              </Field>

              <Field id="termId">
                <FieldLabel required>Học kỳ dự kiến</FieldLabel>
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
            </div>

            {eligibility && !eligibility.eligible && (
              <div className="flex flex-col gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{eligibility.message}</span>
                </div>
                {eligibility.redirectTo && (
                  <Button asChild size="sm" variant="outline">
                    <Link href={eligibility.redirectTo}>
                      <span>Mở nhóm đồ án</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <Field id="title">
                <FieldLabel required>Tên nhóm</FieldLabel>
                <Input
                  id="title"
                  value={title}
                  error={Boolean(fieldErrors.title?.length)}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Cơ sở dữ liệu HK2"
                />
                <FieldHint>4–140 ký tự.</FieldHint>
                <FieldError>{fieldErrors.title?.[0]}</FieldError>
              </Field>

              <Field id="demandReason">
                <FieldLabel required>Nhu cầu</FieldLabel>
                <NativeSelect
                  id="demandReason"
                  value={demandReason}
                  error={Boolean(fieldErrors.demandReason?.length)}
                  onChange={(e) =>
                    setDemandReason(e.target.value as StudyDemandReason)
                  }
                >
                  <option value="accelerate">Học vượt</option>
                  <option value="retake">Học lại</option>
                  <option value="improve">Học cải thiện</option>
                </NativeSelect>
                <FieldError>{fieldErrors.demandReason?.[0]}</FieldError>
              </Field>
            </div>

            <Field id="description">
              <FieldLabel>Lịch học và ghi chú</FieldLabel>
              <Textarea
                id="description"
                value={description}
                error={Boolean(fieldErrors.description?.length)}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ví dụ: Tối thứ Ba, cơ sở chính"
              />
              <FieldError>{fieldErrors.description?.[0]}</FieldError>
            </Field>
          </CardContent>
        </Card>

        <Card className="bg-surface-subtle">
          <CardHeader><CardTitle>Sĩ số nhóm</CardTitle></CardHeader>
          <CardContent>
            <div className="grid gap-4 grid-cols-2">
              <Field id="targetSize">
                <FieldLabel required>Sĩ số mục tiêu</FieldLabel>
                <Input
                  id="targetSize"
                  type="number"
                  min={5}
                  max={120}
                  value={targetSize}
                  error={Boolean(fieldErrors.targetSize?.length)}
                  onChange={(e) => setTargetSize(e.target.value)}
                />
                <FieldHint>5–120 sinh viên.</FieldHint>
                <FieldError>{fieldErrors.targetSize?.[0]}</FieldError>
              </Field>

              <Field id="maxSize">
                <FieldLabel required>Sĩ số tối đa</FieldLabel>
                <Input
                  id="maxSize"
                  type="number"
                  min={5}
                  max={150}
                  value={maxSize}
                  error={Boolean(fieldErrors.maxSize?.length)}
                  onChange={(e) => setMaxSize(e.target.value)}
                />
                <FieldHint>Từ sĩ số mục tiêu đến 150.</FieldHint>
                <FieldError>{fieldErrors.maxSize?.[0]}</FieldError>
              </Field>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
        <p className="text-xs text-text-secondary">Nhóm hiển thị sau khi được duyệt.</p>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/courses">Hủy</Link>
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={Boolean(eligibility && !eligibility.eligible)}
          >
            Gửi duyệt
          </Button>
        </div>
      </div>
    </form>
  );
}
