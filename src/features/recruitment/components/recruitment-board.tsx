"use client";

import * as React from "react";
import { Thread } from "@/features/market/feedback";
import { Share } from "@/features/market/social";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilterPanel } from "@/components/shared/filter-panel";
import { useLiveFilters } from "@/components/shared/use-live-filters";
import {
  Flag,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { StatusPill } from "@/components/shared/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ErrorSummary,
  Field,
  FieldError,
  FieldHint,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { sendContactRequestAction } from "@/features/chat/actions";
import { submitReportAction } from "@/features/moderation/actions";
import {
  closeRecruitmentPostAction,
  createRecruitmentPostAction,
} from "@/features/recruitment/actions";
import { formatRelativeTimeVi } from "@/lib/utils/format";
import type {
  MajorRow,
  ProjectType,
  RecruitmentPostType,
} from "@/types/database";
import type { ProjectGroupListItem, RecruitmentPostItem } from "@/types/domain";

export interface RecruitmentBoardProps {
  posts: RecruitmentPostItem[];
  totalPosts: number;
  myPosts: RecruitmentPostItem[];
  myLedGroups: ProjectGroupListItem[];
  majors: MajorRow[];
  page: number;
  pageSize: number;
  initialQuery: string;
  initialPostType: string;
  initialProjectType: string;
  initialMajorId: string;
  initialOnlyOpen: boolean;
  currentUserId: string | null;
}

export function RecruitmentBoard({
  posts,
  totalPosts,
  myPosts,
  myLedGroups,
  majors,
  page,
  pageSize,
  initialQuery,
  initialPostType,
  initialProjectType,
  initialMajorId,
  initialOnlyOpen,
  currentUserId,
}: RecruitmentBoardProps) {
  const { apply, pending } = useLiveFilters();
  const { toast } = useToast();
  const router = useRouter();
  const [refreshing, refresh] = React.useTransition();
  const refreshFeed = React.useCallback(() => refresh(() => router.refresh()), [router]);
  const isAuthenticated = Boolean(currentUserId);

  const [tab, setTab] = React.useState<"public" | "mine">("public");
  const [query, setQuery] = React.useState<string>(initialQuery);
  const [postTypeFilter, setPostTypeFilter] = React.useState<string>(
    initialPostType,
  );
  const [projectTypeFilter, setProjectTypeFilter] = React.useState<string>(
    initialProjectType,
  );
  const [majorIdFilter, setMajorIdFilter] = React.useState<string>(initialMajorId);
  const [onlyOpen, setOnlyOpen] = React.useState<boolean>(initialOnlyOpen);

  // Create Post Dialog
  const [createOpen, setCreateOpen] = React.useState<boolean>(false);
  const [newPostType, setNewPostType] =
    React.useState<RecruitmentPostType>("seeking_group");
  const [newProjectType, setNewProjectType] =
    React.useState<ProjectType>("specialized");
  const [newProjectGroupId, setNewProjectGroupId] = React.useState<string>(
    myLedGroups[0]?.id ?? "",
  );
  const [newMajorId, setNewMajorId] = React.useState<string>(majors[0]?.id ?? "");
  const [newTitle, setNewTitle] = React.useState<string>("");
  const [newContent, setNewContent] = React.useState<string>("");
  const [newRolesText, setNewRolesText] = React.useState<string>("");
  const [formErrors, setFormErrors] = React.useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>(
    {},
  );
  const [submitCount, setSubmitCount] = React.useState<number>(0);
  const [busy, setBusy] = React.useState<boolean>(false);

  // Contact Dialog
  const [contactTarget, setContactTarget] =
    React.useState<RecruitmentPostItem | null>(null);
  const [contactMessage, setContactMessage] = React.useState<string>("");

  // Report Dialog
  const [reportTarget, setReportTarget] =
    React.useState<RecruitmentPostItem | null>(null);
  const [reportReason, setReportReason] = React.useState<string>("");
  const [reportDetails, setReportDetails] = React.useState<string>("");

  const canRefresh = tab === "public" && page === 1 && !pending && !refreshing && !createOpen && !contactTarget && !reportTarget && query === initialQuery;
  React.useEffect(() => {
    if (!canRefresh) return;
    const tick = () => { if (!document.hidden) refreshFeed(); };
    const timer = window.setInterval(tick, 45000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [canRefresh, refreshFeed]);

  const buildUrl = React.useCallback(
    (overrides?: {
      query?: string;
      postType?: string;
      projectType?: string;
      majorId?: string;
      onlyOpen?: boolean;
      page?: number;
    }) => {
      const params = new URLSearchParams();
      const q = overrides?.query ?? query;
      const pt = overrides?.postType ?? postTypeFilter;
      const prj = overrides?.projectType ?? projectTypeFilter;
      const maj = overrides?.majorId ?? majorIdFilter;
      const open = overrides?.onlyOpen ?? onlyOpen;
      const nextPage = overrides?.page ?? 1;

      if (q.trim()) params.set("q", q.trim());
      if (pt && pt !== "all") params.set("postType", pt);
      if (prj && prj !== "all") params.set("projectType", prj);
      if (maj && maj !== "all") params.set("majorId", maj);
      if (!open) params.set("open", "0");
      if (nextPage > 1) params.set("page", String(nextPage));

      const qs = params.toString();
      return qs ? `/recruitment?${qs}` : "/recruitment";
    },
    [query, postTypeFilter, projectTypeFilter, majorIdFilter, onlyOpen],
  );

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    apply(buildUrl({ page: 1 }));
  };

  const handleResetFilters = () => {
    setQuery("");
    setPostTypeFilter("all");
    setProjectTypeFilter("all");
    setMajorIdFilter("all");
    setOnlyOpen(true);
    apply("/recruitment");
  };

  const handleCreatePost = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setFormErrors([]);
    setFieldErrors({});

    const desiredRoles = newRolesText
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .slice(0, 10);

    try {
      const res = await createRecruitmentPostAction({
        postType: newPostType,
        projectGroupId:
          newPostType === "recruiting_members" ? newProjectGroupId || null : null,
        majorId: newMajorId || null,
        projectType: newProjectType,
        title: newTitle,
        content: newContent,
        desiredRoles,
      });

      if (!res.ok) {
        setFieldErrors(res.error.fieldErrors ?? {});
        setFormErrors([res.error.message]);
        setSubmitCount((c) => c + 1);
        return;
      }

      setCreateOpen(false);
      setNewTitle("");
      setNewContent("");
      setNewRolesText("");
      setTab("mine");
      toast({
        title: "Đã đăng bài tìm đồng đội",
        description:
          "Bài đăng của bạn đang ở trạng thái Chờ duyệt trước khi hiển thị công khai.",
        variant: "success",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleClosePost = async (postId: string) => {
    setBusy(true);
    try {
      const res = await closeRecruitmentPostAction({ postId });
      if (!res.ok) {
        toast({
          title: "Không thể đóng bài đăng",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: "Đã đóng bài đăng tuyển thành viên",
        variant: "default",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSendContact = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!contactTarget) return;
    setBusy(true);
    try {
      const res = await sendContactRequestAction({
        recipientId: contactTarget.authorId,
        postId: contactTarget.id,
        message: contactMessage,
      });
      if (!res.ok) {
        toast({
          title: "Không thể gửi yêu cầu liên hệ",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setContactTarget(null);
      setContactMessage("");
      toast({
        title: "Đã gửi lời mời kết nối trò chuyện",
        description: "Khi người nhận đồng ý, bạn có thể nhắn tin trong mục Tin nhắn.",
        variant: "success",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reportTarget) return;
    setBusy(true);
    try {
      const res = await submitReportAction({
        targetType: "recruitment_post",
        targetId: reportTarget.id,
        reason: reportReason,
        details: reportDetails,
      });
      if (!res.ok) {
        toast({
          title: "Không thể gửi báo cáo",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      setReportTarget(null);
      setReportReason("");
      setReportDetails("");
      toast({
        title: "Đã gửi báo cáo vi phạm",
        description: "Quản trị viên sẽ xem xét nội dung này.",
        variant: "success",
      });
    } finally {
      setBusy(false);
    }
  };

  const hasActiveFilters =
    Boolean(initialQuery) ||
    initialPostType !== "all" ||
    initialProjectType !== "all" ||
    initialMajorId !== "all" ||
    !initialOnlyOpen;

  const renderPostCard = (post: RecruitmentPostItem, showModeration: boolean) => {
    const isOwner = Boolean(currentUserId && post.authorId === currentUserId);

    return (
      <Card key={post.id} className="flex min-w-0 flex-col justify-between wrap-anywhere shadow-xs">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusPill status={post.postType} />
              <StatusPill status={post.projectType} />
              {showModeration && <StatusPill status={post.moderationStatus} />}
            </div>
            <StatusPill
              status={post.isOpen ? "recruiting" : "closed"}
              label={post.isOpen ? "Đang mở" : "Đã đóng"}
            />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-container font-semibold text-primary">{post.authorName.trim().split(/\s+/).slice(-2).map(word => word[0]).join("")}</span>
            <div className="text-xs text-text-secondary"><p className="mb-1 text-sm font-semibold text-text-primary">{post.authorName}</p>
              {post.majorName && post.majorName + " · "}{formatRelativeTimeVi(post.createdAt)}
            </div>
          </div>
          <CardTitle className="mt-3 text-lg">{post.title}</CardTitle>
        </CardHeader>

        <CardContent className="space-y-3">
          <p className="whitespace-pre-line text-sm leading-relaxed text-text-primary">
            {post.content}
          </p>

          {post.desiredRoles.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {post.desiredRoles.map((role) => (
                <Badge key={role} variant="outline">
                  {role}
                </Badge>
              ))}
            </div>
          )}

          {post.projectGroupId && post.projectGroupTitle && (
            <div className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
              <Link
                href={`/projects/${post.projectGroupId}`}
                className="font-semibold text-primary hover:underline"
              >
                {post.projectGroupTitle}
              </Link>
            </div>
          )}

          {showModeration &&
            post.moderationStatus === "rejected" &&
            post.rejectionReason && (
              <div className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-xs text-error">
                Lý do từ chối: {post.rejectionReason}
              </div>
            )}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {post.projectGroupId && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/projects/${post.projectGroupId}`}>Xem nhóm đồ án</Link>
              </Button>
            )}
            {isAuthenticated && !isOwner && post.isOpen && (
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => {
                  setContactTarget(post);
                  setContactMessage(
                    `Chào ${post.authorName}, mình quan tâm đến bài đăng "${post.title}" của bạn.`,
                  );
                }}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Liên hệ</span>
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isOwner && post.isOpen && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={busy}
                onClick={() => handleClosePost(post.id)}
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đóng bài</span>
              </Button>
            )}
            {isAuthenticated && !isOwner && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setReportTarget(post);
                  setReportReason("");
                  setReportDetails("");
                }}
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Báo cáo</span>
              </Button>
            )}
          </div>
        </CardFooter>
        {post.moderationStatus === "approved" && <div className="grid gap-2 px-5 pb-3">
          <Link className="text-sm text-primary" href={"/recruitment/"+post.id}>Xem bài đăng</Link>
          <Share id={post.id} title={post.title}/>
          {currentUserId && <Thread me={currentUserId} post={post.id}/>}
        </div>}
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v === "mine" ? "mine" : "public")}
        >
          <TabsList>
            <TabsTrigger value="public">
              Công khai ({totalPosts})
            </TabsTrigger>
            {isAuthenticated && (
              <TabsTrigger value="mine">
                Bài của tôi ({myPosts.length})
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          {tab === "public" && <Button variant="outline" size="icon" aria-label="Làm mới bảng tin" disabled={pending || refreshing} onClick={refreshFeed}>
            <RefreshCw className={refreshing ? "size-4 motion-safe:animate-spin" : "size-4"} aria-hidden />
          </Button>}
        {isAuthenticated ? (
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button type="button" variant="primary" size="sm">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Đăng bài mới</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Đăng bài tìm nhóm / tuyển thành viên</DialogTitle>
                <DialogDescription>
                  Bài đăng mới sẽ ở trạng thái Chờ duyệt cho đến khi Quản trị viên phê duyệt hiển thị công khai.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreatePost} className="space-y-4">
                <ErrorSummary errors={formErrors} focusTrigger={submitCount} />

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field id="post-type">
                    <FieldLabel required>Loại bài đăng</FieldLabel>
                    <NativeSelect
                      id="post-type"
                      value={newPostType}
                      onChange={(e) =>
                        setNewPostType(e.target.value as RecruitmentPostType)
                      }
                    >
                      <option value="seeking_group">Sinh viên tìm nhóm</option>
                      <option value="recruiting_members">
                        Nhóm tuyển thành viên
                      </option>
                    </NativeSelect>
                  </Field>

                  <Field id="post-project-type">
                    <FieldLabel required>Phân loại đồ án</FieldLabel>
                    <NativeSelect
                      id="post-project-type"
                      value={newProjectType}
                      onChange={(e) =>
                        setNewProjectType(e.target.value as ProjectType)
                      }
                    >
                      <option value="specialized">Đồ án chuyên ngành</option>
                      <option value="graduation">Đồ án tốt nghiệp</option>
                    </NativeSelect>
                  </Field>
                </div>

                {newPostType === "recruiting_members" && (
                  <Field id="post-group">
                    <FieldLabel required>Nhóm đồ án liên kết</FieldLabel>
                    {myLedGroups.length === 0 ? (
                      <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                        Bạn chưa làm trưởng nhóm của nhóm đồ án nào. Hãy{" "}
                        <Link href="/projects/new" className="font-semibold underline">
                          tạo nhóm đồ án trước
                        </Link>{" "}
                        để đăng tin tuyển thành viên.
                      </div>
                    ) : (
                      <NativeSelect
                        id="post-group"
                        value={newProjectGroupId}
                        error={Boolean(fieldErrors.projectGroupId?.length)}
                        onChange={(e) => setNewProjectGroupId(e.target.value)}
                      >
                        {myLedGroups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.title}
                          </option>
                        ))}
                      </NativeSelect>
                    )}
                    <FieldError>{fieldErrors.projectGroupId?.[0]}</FieldError>
                  </Field>
                )}

                <Field id="post-major">
                  <FieldLabel>Ngành học</FieldLabel>
                  <NativeSelect
                    id="post-major"
                    value={newMajorId}
                    onChange={(e) => setNewMajorId(e.target.value)}
                  >
                    <option value="">-- Không giới hạn ngành --</option>
                    {majors.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>

                <Field id="post-title">
                  <FieldLabel required>Tiêu đề</FieldLabel>
                  <Input
                    id="post-title"
                    value={newTitle}
                    error={Boolean(fieldErrors.title?.length)}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Ví dụ: Sinh viên Frontend React/TypeScript tìm nhóm Đồ án chuyên ngành"
                  />
                  <FieldError>{fieldErrors.title?.[0]}</FieldError>
                </Field>

                <Field id="post-roles">
                  <FieldLabel>Vai trò liên quan (phân tách bằng dấu phẩy)</FieldLabel>
                  <Input
                    id="post-roles"
                    value={newRolesText}
                    onChange={(e) => setNewRolesText(e.target.value)}
                    placeholder="Ví dụ: Frontend, UI/UX"
                  />
                  <FieldHint>Tối đa 10 vai trò.</FieldHint>
                </Field>

                <Field id="post-content">
                  <FieldLabel required>Nội dung chi tiết</FieldLabel>
                  <Textarea
                    id="post-content"
                    value={newContent}
                    error={Boolean(fieldErrors.content?.length)}
                    onChange={(e) => setNewContent(e.target.value)}
                    placeholder="Mô tả kỹ năng của bạn hoặc yêu cầu chi tiết cho vị trí đang cần tuyển..."
                  />
                  <FieldError>{fieldErrors.content?.[0]}</FieldError>
                </Field>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCreateOpen(false)}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={busy}
                    disabled={
                      newPostType === "recruiting_members" &&
                      myLedGroups.length === 0
                    }
                  >
                    Gửi bài chờ duyệt
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        ) : (
          <Button asChild size="sm" variant="primary">
            <Link href="/login?next=/recruitment">Đăng nhập để đăng bài</Link>
          </Button>
        )}
        </div>
      </div>

      {tab === "public" && (
        <>
          <div className="grid items-start gap-5">
            <FilterPanel
              onSubmit={handleFilterSubmit} pending={pending} active={hasActiveFilters} onReset={handleResetFilters}
              label="Tìm kiếm bài đăng" placeholder="Tìm bài đăng" value={query}
              onChange={(value) => { setQuery(value); apply(buildUrl({ query: value }), true); }}
            >
              <div>
                <NativeSelect
                  aria-label="Lọc theo loại bài đăng"
                  value={postTypeFilter}
                  onChange={(e) => { setPostTypeFilter(e.target.value); apply(buildUrl({ postType: e.target.value })); }}
                >
                  <option value="all">Mọi loại bài đăng</option>
                  <option value="seeking_group">Sinh viên tìm nhóm</option>
                  <option value="recruiting_members">Nhóm tuyển thành viên</option>
                </NativeSelect>
              </div>

              <div>
                <NativeSelect
                  aria-label="Lọc theo loại đồ án"
                  value={projectTypeFilter}
                  onChange={(e) => { setProjectTypeFilter(e.target.value); apply(buildUrl({ projectType: e.target.value })); }}
                >
                  <option value="all">Mọi loại đồ án</option>
                  <option value="specialized">Đồ án chuyên ngành</option>
                  <option value="graduation">Đồ án tốt nghiệp</option>
                </NativeSelect>
              </div>

              <div>
                <NativeSelect
                  aria-label="Lọc theo ngành"
                  value={majorIdFilter}
                  onChange={(e) => { setMajorIdFilter(e.target.value); apply(buildUrl({ majorId: e.target.value })); }}
                >
                  <option value="all">Mọi ngành</option>
                  {majors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyOpen}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setOnlyOpen(checked);
                    apply(buildUrl({ onlyOpen: checked, page: 1 }));
                  }}
                  className="h-4 w-4 rounded border-border-strong accent-primary"
                />
                <span>Tin đang mở</span>
              </label>
            </FilterPanel>
            <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
              <div className="min-w-0 space-y-4">{posts.length === 0 ? (
                <EmptyState
                  icon={Megaphone}
                  title="Chưa có bài đăng tìm đồng đội phù hợp"
                  action={
                    hasActiveFilters ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleResetFilters}
                      >
                        Đặt lại bộ lọc
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <div className="grid gap-3">
                    {posts.map((post) => renderPostCard(post, false))}
                  </div>
                  <Pagination
                    page={page}
                    pageSize={pageSize}
                    totalCount={totalPosts}
                    createHref={(nextPage) => buildUrl({ page: nextPage })}
                    onPageChange={(nextPage) => apply(buildUrl({ page: nextPage }))}
                    disabled={pending}
                  />
                </>
              )}
              </div>
              <aside className="space-y-2 rounded-xl border border-border bg-surface p-4 xl:sticky xl:top-20">
                <h2 className="mb-3 text-xs font-semibold tracking-widest text-text-secondary uppercase">Khám phá</h2>
                {[{name:"Nhóm đang tuyển",url:"/projects?missing=1"},{name:"Học phần đang mở nhóm",url:"/courses?recruiting=1"},{name:"Lịch & hạn tuyển",url:"/events"},{name:"Tài liệu học phần",url:"/resources"}].map(item=><Link key={item.url} className="flex min-h-11 items-center justify-between rounded-lg bg-surface-subtle px-3 text-sm hover:text-primary" href={item.url}>{item.name}<span aria-hidden>↗</span></Link>)}
              </aside>
            </div>
          </div>
        </>
      )}

      {tab === "mine" && isAuthenticated && (
        <div className="space-y-4">
          {myPosts.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="Bạn chưa có bài đăng nào"
              description="Tạo bài đăng tìm nhóm hoặc tuyển thành viên cho nhóm đồ án của bạn."
              actionLabel="Đăng bài mới"
              onAction={() => setCreateOpen(true)}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {myPosts.map((post) => renderPostCard(post, true))}
            </div>
          )}
        </div>
      )}

      <Dialog
        open={Boolean(contactTarget)}
        onOpenChange={(open) => {
          if (!open) setContactTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gửi lời mời kết nối tới {contactTarget?.authorName}</DialogTitle>
            <DialogDescription>
              Lời nhắn mở đầu sẽ được gửi dưới dạng yêu cầu kết nối trò chuyện 1-1.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSendContact} className="space-y-4">
            <Field id="contact-msg">
              <FieldLabel required>Lời nhắn giới thiệu</FieldLabel>
              <Textarea
                id="contact-msg"
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                minLength={4}
                maxLength={400}
                required
              />
            </Field>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setContactTarget(null)}
              >
                Hủy
              </Button>
              <Button type="submit" variant="primary" loading={busy}>
                Gửi lời mời
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(reportTarget)}
        onOpenChange={(open) => {
          if (!open) setReportTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Báo cáo bài đăng</DialogTitle>
            <DialogDescription>
              Gửi phản ánh tới Quản trị viên nếu bài đăng có nội dung vi phạm hoặc spam.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitReport} className="space-y-4">
            <Field id="recruit-report-reason">
              <FieldLabel required>Lý do báo cáo</FieldLabel>
              <Input
                id="recruit-report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                minLength={4}
                maxLength={120}
                required
              />
            </Field>
            <Field id="recruit-report-details">
              <FieldLabel>Mô tả chi tiết</FieldLabel>
              <Textarea
                id="recruit-report-details"
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                maxLength={1000}
              />
            </Field>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReportTarget(null)}
              >
                Hủy
              </Button>
              <Button type="submit" variant="primary" loading={busy}>
                Gửi báo cáo
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
