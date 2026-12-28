import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  MessagesSquare,
  LibraryBig,
  FolderKanban,
  Plus,
} from "lucide-react";
import { getVerifiedUser } from "@/lib/auth/session";
import { PageTransition } from "@/components/motion/page-transition";
import { CourseRowCard } from "@/components/shared/course-row-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ProjectGroupCard } from "@/components/shared/project-group-card";
import { StatusPill } from "@/components/shared/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listCourses } from "@/features/courses/queries";
import { listMyProjectGroups } from "@/features/project-groups/queries";
import { getRecommendedProjectGroups } from "@/features/recommendations/queries";
import { listRecruitmentPosts } from "@/features/recruitment/queries";
import { listMyStudyGroups } from "@/features/study-groups/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getVerifiedUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const [recommendedGroups, recruitingCoursesResult, myProjects, myStudyGroups, news] =
    await Promise.all([
      getRecommendedProjectGroups({ page: 1, pageSize: 2 }),
      listCourses({ onlyRecruiting: true, page: 1, pageSize: 4 }),
      listMyProjectGroups(user.userId),
      listMyStudyGroups(user.userId),
      listRecruitmentPosts({ onlyOpen: true, pageSize: 3 }, user.userId),
    ]);

  const recruitingCourses = recruitingCoursesResult.items.slice(0, 2);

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
    <PageTransition className="space-y-5">
      <header className="campus-grid rounded-2xl px-3 py-6 text-center text-white sm:py-9">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-.04em] wrap-anywhere sm:text-4xl">
            Xin chào, {user.displayName}!
          </h1>
          <div className="mt-5 flex flex-wrap justify-center gap-2 sm:gap-3">
            <Button
              asChild
              size="sm"
              className="gap-1 rounded-full px-2.5 text-xs sm:min-h-10 sm:px-5 sm:text-sm"
            >
              <Link href="/projects/new">
                <Plus className="size-4" aria-hidden />
                Tạo nhóm đồ án
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="border-white/25 bg-white/5 text-white hover:bg-white/15 gap-1 rounded-full px-2.5 text-xs sm:min-h-10 sm:px-5 sm:text-sm"
            >
              <Link href="/study-groups/new">
                <Plus className="size-4" aria-hidden />
                Mở nhóm học vượt
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <nav aria-label="Khám phá" className="grid grid-cols-3 gap-2 sm:gap-4">
        {[
          { href: "/recruitment", label: "Bảng tin", icon: MessagesSquare },
          { href: "/resources", label: "Tài liệu", icon: LibraryBig },
          { href: "/events", label: "Sự kiện", icon: CalendarDays },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-3 text-xs font-semibold hover:border-primary sm:flex-row sm:gap-3 sm:px-4 sm:text-sm"
          >
            <Icon aria-hidden className="size-5 text-primary" />
            {label}
            <ArrowRight aria-hidden className="ml-auto hidden size-4 text-text-secondary sm:block" />
          </Link>
        ))}
      </nav>

      {!user.onboardingCompleted && (
        <Card className="border-border bg-primary-container/60">
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <p className="text-sm font-semibold text-primary-hover">Thêm kỹ năng để nhận gợi ý nhóm.</p>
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
                href="/projects?sort=match"
                className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            {recommendedGroups.length > 0 ? (
              <div className={recommendedGroups.length === 1 ? "grid" : "grid gap-4 md:grid-cols-2"}>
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
          {news.items.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Bảng tin mới
                  <Link href="/recruitment" aria-label="Mở bảng tin" className="text-primary">
                    <ArrowRight className="size-4" />
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {news.items.map((post) => (
                  <Link
                    key={post.id}
                    href={"/recruitment?q=" + encodeURIComponent(post.title.slice(0, 70))}
                    className="block py-3 first:pt-0 last:pb-0 hover:text-primary"
                  >
                    <p className="mb-1 text-xs font-semibold text-primary">
                      {post.postType === "seeking_group" ? "Tìm nhóm" : "Tuyển thành viên"}
                    </p>
                    <p className="line-clamp-2 text-sm font-medium wrap-anywhere">{post.title}</p>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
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
                          <p className="truncate text-sm font-medium text-text-primary">{item.title}</p>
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
                <p className="text-sm text-text-secondary">Bạn chưa tham gia nhóm nào.</p>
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
                          <p className="truncate text-sm font-medium text-text-primary">{req.title}</p>
                          <p className="text-xs text-text-secondary">{req.subtitle}</p>
                        </div>
                        <StatusPill status="pending" label={req.badge} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-text-secondary">Không có yêu cầu chờ duyệt.</p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </PageTransition>
  );
}
