import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Clock,
  FolderKanban,
  Plus,
  Users,
} from "lucide-react";
import { getVerifiedUser } from "@/lib/auth/session";
import { PageTransition } from "@/components/motion/page-transition";
import { CourseRowCard } from "@/components/shared/course-row-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ProjectGroupCard } from "@/components/shared/project-group-card";
import { StatusPill } from "@/components/shared/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listCourses } from "@/features/courses/queries";
import { listMyProjectGroups } from "@/features/project-groups/queries";
import { getRecommendedProjectGroups } from "@/features/recommendations/queries";
import { listMyStudyGroups } from "@/features/study-groups/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getVerifiedUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const [recommendedGroups, recruitingCoursesResult, myProjects, myStudyGroups] =
    await Promise.all([
      getRecommendedProjectGroups({ page: 1, pageSize: 4 }),
      listCourses({ onlyRecruiting: true, page: 1, pageSize: 4 }),
      listMyProjectGroups(user.userId),
      listMyStudyGroups(user.userId),
    ]);

  const recruitingCourses = recruitingCoursesResult.items.slice(0, 4);

  const joinedGroups = [
    ...myProjects.groups.map((g) => ({
      id: g.id,
      title: g.title,
      href: `/projects/${g.id}`,
      kindLabel: g.projectType === "graduation" ? "Đồ án tốt nghiệp" : "Đồ án chuyên ngành",
      status: g.moderationStatus === "approved" ? g.operationalStatus : g.moderationStatus,
      memberInfo: `${g.currentMemberCount}/${g.maxMembers} thành viên`,
    })),
    ...myStudyGroups.map((g) => ({
      id: g.id,
      title: `${g.courseCode} — ${g.title}`,
      href: `/study-groups/${g.id}`,
      kindLabel: "Học vượt",
      status: g.moderationStatus === "approved" ? g.operationalStatus : g.moderationStatus,
      memberInfo: `${g.memberCount}/${g.targetSize} sĩ số đề xuất`,
    })),
  ].slice(0, 4);

  const pendingRequests = [
    ...myProjects.incomingRequests
      .filter((r) => r.status === "pending")
      .map((r) => ({
        id: r.id,
        title: `${r.applicantName} xin vào ${r.projectGroupTitle}`,
        subtitle: `Vị trí: ${r.desiredRole}`,
        href: `/projects/${r.projectGroupId}`,
        badge: "Cần duyệt",
      })),
    ...myProjects.outgoingRequests
      .filter((r) => r.status === "pending")
      .map((r) => ({
        id: r.id,
        title: `Đã gửi đơn vào ${r.projectGroupTitle}`,
        subtitle: `Vị trí: ${r.desiredRole}`,
        href: `/projects/${r.projectGroupId}`,
        badge: "Đang chờ",
      })),
  ].slice(0, 4);

  return (
    <PageTransition className="space-y-8">
      <PageHeader
        title={`Xin chào, ${user.displayName}`}
        description="Theo dõi các nhóm đồ án phù hợp, lớp học vượt đang tuyển và trạng thái tham gia của bạn."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/study-groups/new">
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Mở nhóm học vượt</span>
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/projects/new">
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Tạo nhóm đồ án</span>
              </Link>
            </Button>
          </>
        }
      />

      {!user.onboardingCompleted && (
        <Card className="border-[#F3DCE6] bg-[#FCE7F3]/60">
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#9D174D]">
                Hoàn thiện hồ sơ kỹ năng để nhận gợi ý nhóm chính xác hơn
              </p>
              <p className="text-xs text-[#6B5B65]">
                Cập nhật ngành học, vai trò mong muốn và danh sách kỹ năng của bạn.
              </p>
            </div>
            <Button asChild size="sm">
              <Link href="/onboarding">Cập nhật hồ sơ</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Section 1: Nhóm phù hợp với bạn */}
      <section aria-labelledby="heading-recommended-groups" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="heading-recommended-groups"
              className="text-lg font-semibold tracking-tight text-[#1F1219]"
            >
              Nhóm phù hợp với bạn
            </h2>
            <p className="text-xs text-[#6B5B65]">
              Đối chiếu theo kỹ năng bắt buộc và kỹ năng ưu tiên trong hồ sơ của bạn.
            </p>
          </div>
          <Link
            href="/projects"
            className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-[#BE185D] hover:text-[#9D174D]"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        {recommendedGroups.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {recommendedGroups.map((group) => (
              <ProjectGroupCard
                key={group.id}
                group={group}
                href={`/projects/${group.id}`}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FolderKanban}
            title="Chưa có gợi ý nhóm phù hợp"
            description="Khi bạn cập nhật kỹ năng và có nhóm đồ án đang tuyển thành viên, tối đa 3–4 nhóm phù hợp nhất sẽ hiển thị tại đây."
            actionLabel="Tìm nhóm đồ án"
            actionHref="/projects"
          />
        )}
      </section>

      {/* Section 2: Môn học đang tuyển thành viên */}
      <section aria-labelledby="heading-recruiting-courses" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="heading-recruiting-courses"
              className="text-lg font-semibold tracking-tight text-[#1F1219]"
            >
              Môn học đang tuyển thành viên
            </h2>
            <p className="text-xs text-[#6B5B65]">
              Các học phần hiện có nhóm tập hợp nhu cầu học vượt, học lại hoặc cải thiện.
            </p>
          </div>
          <Link
            href="/courses"
            className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-[#BE185D] hover:text-[#9D174D]"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        {recruitingCourses.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-[#F3DCE6] bg-[#FFFFFF] divide-y divide-[#F3DCE6]">
            {recruitingCourses.map((course) => (
              <CourseRowCard
                key={course.id}
                course={course}
                className="rounded-none border-0 hover:bg-[#FDF2F8]/60"
                viewHref={`/courses/${course.id}`}
                createHref={
                  course.linkedProjectType
                    ? `/projects/new?type=${course.linkedProjectType}`
                    : `/study-groups/new?courseId=${course.id}`
                }
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={BookOpen}
            title="Chưa có môn học nào đang mở nhóm"
            description="Danh sách các học phần đang có nhóm học vượt sẽ được hiển thị tại đây."
            actionLabel="Xem danh mục học phần"
            actionHref="/courses"
          />
        )}
      </section>

      {/* Section 3 & 4: Nhóm đã tham gia & Yêu cầu đang chờ xử lý */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <CardTitle className="min-w-0">Nhóm đã tham gia</CardTitle>
            <Link
              href="/my-groups"
              className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-[#BE185D] hover:text-[#9D174D]"
            >
              <span>Xem tất cả</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {joinedGroups.length > 0 ? (
              <ul className="divide-y divide-[#F3DCE6]">
                {joinedGroups.map((item) => (
                  <li key={`${item.kindLabel}-${item.id}`} className="py-2.5 first:pt-0 last:pb-0">
                    <Link
                      href={item.href}
                      className="flex items-center justify-between gap-3 rounded-lg p-1.5 transition-colors hover:bg-[#FDF2F8]/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1F1219]">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#6B5B65] tabular-nums">
                          {item.kindLabel} · {item.memberInfo}
                        </p>
                      </div>
                      <StatusPill status={item.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={Users}
                title="Bạn chưa tham gia nhóm nào"
                description="Tham gia một nhóm đồ án hoặc nhóm học vượt để bắt đầu trao đổi cùng thành viên."
                actionLabel="Đi tới Nhóm của tôi"
                actionHref="/my-groups"
                className="border-none bg-[#FDF8FA] py-8"
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <CardTitle className="min-w-0">Yêu cầu đang chờ xử lý</CardTitle>
            <Link
              href="/my-groups"
              className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-[#BE185D] hover:text-[#9D174D]"
            >
              <span>Xem tất cả</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {pendingRequests.length > 0 ? (
              <ul className="divide-y divide-[#F3DCE6]">
                {pendingRequests.map((req) => (
                  <li key={req.id} className="py-2.5 first:pt-0 last:pb-0">
                    <Link
                      href={req.href}
                      className="flex items-center justify-between gap-3 rounded-lg p-1.5 transition-colors hover:bg-[#FDF2F8]/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1F1219]">
                          {req.title}
                        </p>
                        <p className="text-xs text-[#6B5B65]">{req.subtitle}</p>
                      </div>
                      <StatusPill status="pending" label={req.badge} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={Clock}
                title="Không có yêu cầu chờ duyệt"
                description="Các yêu cầu xin gia nhập nhóm bạn đã gửi hoặc cần xét duyệt sẽ hiển thị tại đây."
                actionLabel="Xem bài tuyển thành viên"
                actionHref="/recruitment"
                className="border-none bg-[#FDF8FA] py-8"
              />
            )}
          </CardContent>
        </Card>
      </div>
    </PageTransition>
  );
}
