import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { listCourses } from "@/features/courses/queries";
import { getProfileReferenceData } from "@/features/profile/queries";
import { CreateStudyGroupForm } from "@/features/study-groups/components/create-study-group-form";
import { requireAuthPage } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

interface NewStudyGroupPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function NewStudyGroupPage({
  searchParams,
}: NewStudyGroupPageProps) {
  await requireAuthPage("/login");
  const params = await searchParams;
  const rawCourseId = params.courseId;
  const initialCourseId = Array.isArray(rawCourseId)
    ? (rawCourseId[0] ?? "")
    : (rawCourseId ?? "");

  const [coursesResult, refData] = await Promise.all([
    listCourses({ page: 1, pageSize: 100 }),
    getProfileReferenceData(),
  ]);

  return (
    <PageTransition>
      <div className="mx-auto max-w-5xl space-y-5">
        <PageHeader
          title="Mở nhóm học vượt"
          breadcrumbs={[
            { label: "Học phần", href: "/courses" },
          ]}
        />

        <CreateStudyGroupForm
          courses={coursesResult.items}
          terms={refData.terms}
          initialCourseId={initialCourseId}
        />
      </div>
    </PageTransition>
  );
}
