import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  FolderKanban,
  Plus,
} from "lucide-react";
import { getVerifiedUser } from "@/lib/auth/session";
import { getServerLocale } from "@/lib/preferences/server";
import { getMessages } from "@/lib/preferences/dictionary";
import { PageTransition } from "@/components/motion/page-transition";
import { CourseRowCard } from "@/components/shared/course-row-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ProjectGroupCard } from "@/components/shared/project-group-card";
import { StatusPill } from "@/components/shared/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
import { listCourses } from "@/features/courses/queries";
import { listMyProjectGroups } from "@/features/project-groups/queries";
import { getRecommendedProjectGroups } from "@/features/recommendations/queries";
import { listRecruitmentPosts } from "@/features/recruitment/queries";
import { listMyStudyGroups } from "@/features/study-groups/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [user, locale] = await Promise.all([getVerifiedUser(), getServerLocale()]);

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const t = getMessages(locale);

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
      kindLabel: g.projectType === "graduation" ? t.dashboard.kindGraduation : t.dashboard.kindSpecialized,
      status: g.moderationStatus === "approved" ? g.operationalStatus : g.moderationStatus,
      memberInfo: t.dashboard.membersSuffix(g.currentMemberCount, g.maxMembers),
    })),
    ...myStudyGroups.map((g) => ({
      id: g.id,
      title: `${g.courseCode} — ${g.title}`,
      href: `/study-groups/${g.id}`,
      kindLabel: t.dashboard.kindStudy,
      status: g.moderationStatus === "approved" ? g.operationalStatus : g.moderationStatus,
      memberInfo: t.dashboard.targetSuffix(g.memberCount, g.targetSize),
    })),
  ].slice(0, 4);

  const pendingRequests = [
    ...myProjects.incomingRequests
      .filter((r) => r.status === "pending")
      .map((r) => ({
        id: r.id,
        title: t.dashboard.incomingTitle(r.applicantName, r.projectGroupTitle),
        subtitle: t.dashboard.roleLabel(r.desiredRole),
        href: `/projects/${r.projectGroupId}`,
        badge: t.dashboard.badgeNeedsReview,
      })),
    ...myProjects.outgoingRequests
      .filter((r) => r.status === "pending")
      .map((r) => ({
        id: r.id,
        title: t.dashboard.outgoingTitle(r.projectGroupTitle),
        subtitle: t.dashboard.roleLabel(r.desiredRole),
        href: `/projects/${r.projectGroupId}`,
        badge: t.dashboard.badgeWaiting,
      })),
  ].slice(0, 4);

  const hasProjectActivity =
    myProjects.groups.length > 0 || myProjects.outgoingRequests.length > 0;
  const hasStudyActivity = myStudyGroups.length > 0;
  const hasAnyActivity = joinedGroups.length > 0 || pendingRequests.length > 0;
  const showGettingStarted = !user.onboardingCompleted || !hasAnyActivity;

  const starterSteps = [
    {
      id: "profile",
      title: t.dashboard.steps.profileTitle,
      description: t.dashboard.steps.profileDesc,
      href: "/onboarding",
      done: user.onboardingCompleted,
    },
    {
      id: "project",
      title: t.dashboard.steps.projectTitle,
      description: t.dashboard.steps.projectDesc,
      href: user.onboardingCompleted ? "/projects?sort=match" : "/projects",
      done: hasProjectActivity,
    },
    {
      id: "study",
      title: t.dashboard.steps.studyTitle,
      description: t.dashboard.steps.studyDesc,
      href: "/courses",
      done: hasStudyActivity,
    },
  ];
  const completedStepCount = starterSteps.filter((step) => step.done).length;
  const nextActiveStepId = starterSteps.find((step) => !step.done)?.id ?? null;

  return (
    <PageTransition className="space-y-8">
      <header className="campus-grid rounded-2xl border border-border px-5 py-6 text-text-primary sm:px-8 sm:py-8">
        {showGettingStarted ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,23rem)] lg:items-center">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-[-.04em] text-text-primary wrap-anywhere sm:text-4xl">
                {t.dashboard.greeting(user.displayName)}
              </h1>
              <p className="mt-2.5 max-w-[52ch] text-sm leading-relaxed text-text-secondary sm:text-[15px]">
                {!user.onboardingCompleted
                  ? t.dashboard.heroOnboardingDesc
                  : t.dashboard.heroReadyDesc}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button asChild size="md" className="gap-1.5 rounded-full px-5">
                  <Link href={!user.onboardingCompleted ? "/onboarding" : "/projects?sort=match"}>
                    <span>
                      {!user.onboardingCompleted
                        ? t.dashboard.ctaUpdateProfile
                        : t.dashboard.ctaFindMatch}
                    </span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="md"
                  className="gap-1.5 rounded-full border-border-strong bg-surface/70 px-4 text-text-primary hover:border-primary/60 hover:bg-surface"
                >
                  <Link href={!user.onboardingCompleted ? "/projects" : "/projects/new"}>
                    {!user.onboardingCompleted ? (
                      <span>{t.dashboard.ctaExploreProjects}</span>
                    ) : (
                      <>
                        <Plus className="size-4" aria-hidden="true" />
                        <span>{t.dashboard.ctaCreateProject}</span>
                      </>
                    )}
                  </Link>
                </Button>
                <Link
                  href={!user.onboardingCompleted ? "/projects/new" : "/study-groups/new"}
                  className="inline-flex min-h-10 items-center rounded-lg px-2 text-xs font-medium text-text-secondary transition-colors hover:text-primary"
                >
                  {!user.onboardingCompleted
                    ? t.dashboard.quickCreateProject
                    : t.dashboard.quickOpenStudyGroup}
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-bg/85 p-4">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <h2 className="text-sm font-semibold text-text-primary">
                  {t.dashboard.quickStartTitle}
                </h2>
                <span className="text-xs font-semibold tabular-nums text-primary">
                  {t.dashboard.quickStartProgress(completedStepCount, starterSteps.length)}
                </span>
              </div>
              <ol className="mt-3 space-y-2">
                {starterSteps.map((step) => {
                  const isCurrent = step.id === nextActiveStepId;
                  return (
                    <li key={step.id}>
                      <Link
                        href={step.href}
                        className={cn(
                          "group flex min-h-12 items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors",
                          isCurrent
                            ? "border-primary/50 bg-primary-container/40 hover:border-primary"
                            : step.done
                              ? "border-border/60 bg-surface/35 text-text-secondary hover:border-border-strong"
                              : "border-border/80 bg-surface/55 hover:border-border-strong",
                        )}
                      >
                        {step.done ? (
                          <CheckCircle2
                            className="size-4 shrink-0 text-success"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className={cn(
                              "size-4 shrink-0",
                              isCurrent ? "text-primary" : "text-text-secondary",
                            )}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        )}
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block text-sm font-semibold leading-snug",
                              step.done
                                ? "text-text-secondary line-through"
                                : isCurrent
                                  ? "text-on-primary-container"
                                  : "text-text-primary",
                            )}
                          >
                            {step.title}
                          </span>
                          <span className="mt-0.5 block text-xs leading-snug text-text-secondary">
                            {step.description}
                          </span>
                        </span>
                        <ArrowRight
                          className={cn(
                            "size-4 shrink-0 transition-transform group-hover:translate-x-0.5",
                            isCurrent ? "text-primary" : "text-text-secondary",
                          )}
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-[-.04em] text-text-primary wrap-anywhere sm:text-3xl">
                {t.dashboard.greeting(user.displayName)}
              </h1>
              <p className="mt-1.5 text-sm text-text-secondary tabular-nums">
                {t.dashboard.activeSummary(joinedGroups.length, pendingRequests.length)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button asChild size="sm" className="gap-1.5 rounded-full px-4 sm:min-h-10 sm:px-5">
                <Link href="/projects/new">
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{t.dashboard.ctaCreateProject}</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-full border-border-strong bg-surface/70 px-4 text-text-primary hover:border-primary/60 hover:bg-surface sm:min-h-10"
              >
                <Link href="/study-groups/new">
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{t.dashboard.ctaOpenStudyGroup}</span>
                </Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,20rem)]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="heading-recommended-groups" className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="heading-recommended-groups"
                  className="text-lg font-semibold tracking-tight text-text-primary"
                >
                  {user.onboardingCompleted
                    ? t.dashboard.recommendedTitle
                    : t.dashboard.recruitingTitle}
                </h2>
                <p className="mt-1 text-xs text-text-secondary">
                  {user.onboardingCompleted
                    ? t.dashboard.recommendedDesc
                    : t.dashboard.recruitingDesc}
                </p>
              </div>
              <Link
                href="/projects?sort=match"
                className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                <span>{t.common.viewAll}</span>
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
                    needsProfileForMatch={!user.onboardingCompleted}
                    locale={locale}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FolderKanban}
                title={t.dashboard.emptyRecommended}
                actionLabel={t.dashboard.emptyRecommendedCta}
                actionHref="/projects"
              />
            )}
          </section>

          <section aria-labelledby="heading-recruiting-courses" className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="heading-recruiting-courses"
                  className="text-lg font-semibold tracking-tight text-text-primary"
                >
                  {t.dashboard.coursesTitle}
                </h2>
                <p className="mt-1 text-xs text-text-secondary">{t.dashboard.coursesDesc}</p>
              </div>
              <Link
                href="/courses"
                className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                <span>{t.common.viewAll}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            {recruitingCourses.length > 0 ? (
              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                {recruitingCourses.map((course) => (
                  <CourseRowCard
                    key={course.id}
                    course={course}
                    className="rounded-none border-0 hover:bg-surface-subtle/60"
                    subtleCreate
                    locale={locale}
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
                title={t.dashboard.emptyCourses}
                actionLabel={t.dashboard.emptyCoursesCta}
                actionHref="/courses"
              />
            )}
          </section>
        </div>

        <aside aria-label={t.dashboard.activityTitle} className="min-w-0 space-y-5">
          {hasAnyActivity ? (
            <>
              {pendingRequests.length > 0 && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
                    <CardTitle className="min-w-0">{t.dashboard.pendingTitle}</CardTitle>
                    <Link
                      href="/my-groups"
                      className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:text-primary-hover"
                    >
                      <span>{t.common.viewAll}</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </CardHeader>
                  <CardContent>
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
                            <StatusPill status="pending" label={req.badge} locale={locale} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
                  <CardTitle className="min-w-0">{t.dashboard.joinedTitle}</CardTitle>
                  <Link
                    href="/my-groups"
                    className="inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:text-primary-hover"
                  >
                    <span>{t.common.viewAll}</span>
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
                            <StatusPill status={item.status} locale={locale} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-text-secondary">{t.dashboard.joinedPendingOnly}</p>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <Compass className="size-4 text-primary" aria-hidden="true" />
                  <span>{t.dashboard.activityTitle}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <p className="text-sm leading-relaxed text-text-secondary">
                  {t.dashboard.activityEmptyDesc}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/projects">{t.dashboard.activityFindProjects}</Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm" className="text-text-secondary hover:text-primary">
                    <Link href="/courses">{t.dashboard.activityViewCourses}</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {news.items.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between">
                  <span>{t.dashboard.newsTitle}</span>
                  <Link
                    href="/recruitment"
                    aria-label={t.dashboard.openNewsLabel}
                    className="inline-flex min-h-9 min-w-9 items-center justify-end text-primary hover:text-primary-hover"
                  >
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {news.items.map((post) => (
                  <Link
                    key={post.id}
                    href={"/recruitment?q=" + encodeURIComponent(post.title.slice(0, 70))}
                    className="block py-3 first:pt-0 last:pb-0 transition-colors hover:text-primary"
                  >
                    <p className="mb-1 text-xs font-semibold text-primary">
                      {post.postType === "seeking_group"
                        ? t.status.seeking_group
                        : t.status.recruiting_members}
                    </p>
                    <p className="line-clamp-2 text-sm font-medium wrap-anywhere">{post.title}</p>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </PageTransition>
  );
}
