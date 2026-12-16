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
        <Card className="border-border bg-primary-container/60">
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <p className="text-sm font-semibold text-primary-hover">
              Thêm kỹ năng để nhận gợi ý nhóm.
            </p>
            <Button asChild size="sm">
              <Link href="/onboarding">Cập nhật hồ sơ</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,19rem)]">
        <div className="min-w-0 space-y-7">
          <section aria-labelledby="heading-recommended-groups" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2
                  id="heading-recommended-groups"
                  className="text-lg font-semibold tracking-tight text-text-primary"
                >
                  Nhóm phù hợp với bạn
                </h2>
              </div>
              <Link
                href="/projects"
                className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:text-primary-hover"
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
                    compact
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FolderKanban}
                title="Chưa có gợi ý nhóm phù hợp"
                actionLabel="Tìm nhóm đồ án"
                actionHref="/projects"
              />
            )}
          </section>

          <section aria-labelledby="heading-recruiting-courses" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2
                  id="heading-recruiting-courses"
                  className="text-lg font-semibold tracking-tight text-text-primary"
                >
                  Học phần đang mở nhóm
                </h2>
              </div>
              <Link
                href="/courses"
                className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            {recruitingCourses.length > 0 ? (
              <div className="overflow-hidden rounded-xl border border-border bg-surface divide-y divide-border">
                {recruitingCourses.map((course) => (
                  <CourseRowCard
                    key={course.id}
                    course={course}
                    className="rounded-none border-0 hover:bg-surface-subtle/60"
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
                actionLabel="Xem danh mục học phần"
                actionHref="/courses"
              />
            )}
          </section>
        </div>
        <aside aria-label="Hoạt động của bạn" className="min-w-0 space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
              <CardTitle className="min-w-0">Nhóm đã tham gia</CardTitle>
              <Link
                href="/my-groups"
                className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </CardHeader>
            <CardContent>
              {joinedGroups.length > 0 ? (
                <ul className="divide-y divide-border">
                  {joinedGroups.map((item) => (
                    <li key={`${item.kindLabel}-${item.id}`} className="py-2.5 first:pt-0 last:pb-0">
                      <Link
                        href={item.href}
                        className="flex items-center justify-between gap-3 rounded-lg p-1.5 transition-colors hover:bg-surface-subtle/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-text-primary">
                            {item.title}
                          </p>
                          <p className="text-xs text-text-secondary tabular-nums">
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
                  actionLabel="Đi tới Nhóm của tôi"
                  actionHref="/my-groups"
                  className="border-none bg-bg py-8"
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
              <CardTitle className="min-w-0">Yêu cầu chờ duyệt</CardTitle>
              <Link
                href="/my-groups"
                className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </CardHeader>
            <CardContent>
              {pendingRequests.length > 0 ? (
                <ul className="divide-y divide-border">
                  {pendingRequests.map((req) => (
                    <li key={req.id} className="py-2.5 first:pt-0 last:pb-0">
                      <Link
                        href={req.href}
                        className="flex items-center justify-between gap-3 rounded-lg p-1.5 transition-colors hover:bg-surface-subtle/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-text-primary">
                            {req.title}
                          </p>
                          <p className="text-xs text-text-secondary">{req.subtitle}</p>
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
                  actionLabel="Xem bài tuyển thành viên"
                  actionHref="/recruitment"
                  className="border-none bg-bg py-8"
                />
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </PageTransition>
  );
}
