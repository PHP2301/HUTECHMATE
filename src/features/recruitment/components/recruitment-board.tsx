"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Flag,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { StatusPill } from "@/components/shared/status-pill";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  isAuthenticated: boolean;
  currentUserId: string | null;
}

const SUGGESTED_ROLES = [
  "Frontend",
  "Backend",
  "Fullstack",
  "Mobile",
  "UI/UX",
  "Data",
  "AI",
  "DevOps",
  "QA/Tester",
] as const;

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
  isAuthenticated,
  currentUserId,
}: RecruitmentBoardProps) {
  const router = useRouter();
  const { toast } = useToast();

  // Filter state
  const [query, setQuery] = React.useState<string>(initialQuery);
  const [postTypeFilter, setPostTypeFilter] =
    React.useState<string>(initialPostType);
  const [projectTypeFilter, setProjectTypeFilter] =
    React.useState<string>(initialProjectType);
  const [majorFilter, setMajorFilter] = React.useState<string>(initialMajorId);
  const [onlyOpen, setOnlyOpen] = React.useState<boolean>(initialOnlyOpen);

  // Create Post Dialog state
  const [createOpen, setCreateOpen] = React.useState<boolean>(false);
  const [postType, setPostType] =
    React.useState<RecruitmentPostType>("seeking_group");
  const [projectGroupId, setProjectGroupId] = React.useState<string>(
    myLedGroups[0]?.id ?? "",
  );
  const [projectType, setProjectType] =
    React.useState<ProjectType>("specialized");
  const [majorId, setMajorId] = React.useState<string>(majors[0]?.id ?? "");
  const [title, setTitle] = React.useState<string>("");
  const [content, setContent] = React.useState<string>("");
  const [desiredRoles, setDesiredRoles] = React.useState<string[]>([]);
  const [customRole, setCustomRole] = React.useState<string>("");
  const [formErrors, setFormErrors] = React.useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>(
    {},
  );
  const [busy, setBusy] = React.useState<boolean>(false);

  // Contact / Report dialogs
  const [contactTarget, setContactTarget] =
    React.useState<RecruitmentPostItem | null>(null);
  const [contactMessage, setContactMessage] = React.useState<string>("");
  const [reportTarget, setReportTarget] =
    React.useState<RecruitmentPostItem | null>(null);
  const [reportReason, setReportReason] = React.useState<string>("");
  const [reportDetails, setReportDetails] = React.useState<string>("");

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
      const nextQ = overrides?.query ?? query;
      const nextPostType = overrides?.postType ?? postTypeFilter;
      const nextProjectType = overrides?.projectType ?? projectTypeFilter;
      const nextMajor = overrides?.majorId ?? majorFilter;
      const nextOnlyOpen = overrides?.onlyOpen ?? onlyOpen;
      const nextPage = overrides?.page ?? 1;

      if (nextQ.trim()) params.set("q", nextQ.trim());
      if (nextPostType && nextPostType !== "all")
        params.set("postType", nextPostType);
      if (nextProjectType && nextProjectType !== "all")
        params.set("projectType", nextProjectType);
      if (nextMajor && nextMajor !== "all") params.set("majorId", nextMajor);
      if (!nextOnlyOpen) params.set("onlyOpen", "0");
      if (nextPage > 1) params.set("page", String(nextPage));

      const qs = params.toString();
      return qs ? `/recruitment?${qs}` : "/recruitment";
    },
    [query, postTypeFilter, projectTypeFilter, majorFilter, onlyOpen],
  );

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(buildUrl({ page: 1 }));
  };

  const handleResetFilters = () => {
    setQuery("");
    setPostTypeFilter("all");
    setProjectTypeFilter("all");
    setMajorFilter("all");
    setOnlyOpen(true);
    router.push("/recruitment");
  };

  const toggleRole = (roleName: string) => {
    const trimmed = roleName.trim();
    if (!trimmed) return;
    setDesiredRoles((prev) =>
      prev.includes(trimmed)
        ? prev.filter((r) => r !== trimmed)
        : prev.length < 10
          ? [...prev, trimmed]
          : prev,
    );
  };

  const handleAddCustomRole = () => {
    const trimmed = customRole.trim();
    if (!trimmed) return;
    if (!desiredRoles.includes(trimmed) && desiredRoles.length < 10) {
      setDesiredRoles((prev) => [...prev, trimmed]);
    }
    setCustomRole("");
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFormErrors([]);
    setFieldErrors({});

    try {
      const res = await createRecruitmentPostAction({
        postType,
        projectGroupId:
          postType === "recruiting_members" ? projectGroupId || null : null,
        majorId: majorId || null,
        projectType,
        title,
        content,
        desiredRoles,
      });

      if (!res.ok) {
        setFieldErrors(res.error.fieldErrors ?? {});
        setFormErrors([res.error.message]);
        return;
      }

      setCreateOpen(false);
      setTitle("");
      setContent("");
      setDesiredRoles([]);
      toast({
        title: "Đã đăng bài tìm đồng đội",
        description:
          "Bài đăng đang ở trạng thái Chờ duyệt và sẽ hiển thị công khai sau khi Quản trị viên phê duyệt.",
        variant: "success",
      });
      router.refresh();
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
        title: "Đã đóng bài đăng tuyển",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactTarget) return;
    setBusy(true);
    try {
      const res = await sendContactRequestAction({
        recipientId: contactTarget.authorId,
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
        title: "Đã gửi yêu cầu liên hệ",
        description:
          "Khi đối phương chấp nhận, bạn có thể nhắn tin trực tiếp tại mục Tin nhắn.",
        variant: "success",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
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

  const renderPostCard = (post: RecruitmentPostItem, showModeration = false) => {
    const isAuthor = Boolean(currentUserId && post.authorId === currentUserId);
    return (
      <Card key={post.id} className="flex flex-col justify-between">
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

          <CardTitle className="mt-2 min-w-0 break-words">{post.title}</CardTitle>
          <CardDescription>
            {post.authorName}
            {post.majorName ? ` · ${post.majorName}` : ""} ·{" "}
            {formatRelativeTimeVi(post.createdAt)}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <p className="whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
            {post.content}
          </p>

          {post.desiredRoles.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {post.desiredRoles.map((r) => (
                <Badge key={r} variant="secondary">
                  {r}
                </Badge>
              ))}
            </div>
          )}

          {post.projectGroupId && (
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs">
              Nhóm liên kết:{" "}
              <Link
                href={`/projects/${post.projectGroupId}`}
                className="font-semibold text-[#2563EB] hover:underline"
              >
                {post.projectGroupTitle || "Xem chi tiết nhóm đồ án"}
              </Link>
            </div>
          )}

          {showModeration &&
            post.moderationStatus === "rejected" &&
            post.rejectionReason && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                Lý do từ chối: {post.rejectionReason}
              </div>
            )}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {post.projectGroupId && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/projects/${post.projectGroupId}`}>Xem nhóm</Link>
              </Button>
            )}
            {isAuthenticated && !isAuthor && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setContactTarget(post)}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Liên hệ</span>
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAuthor && post.isOpen && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={busy}
                onClick={() => handleClosePost(post.id)}
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đóng bài</span>
              </Button>
            )}
            {isAuthenticated && !isAuthor && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setReportTarget(post)}
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Báo cáo</span>
              </Button>
            )}
          </div>
        </CardFooter>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleFilterSubmit}
        className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4"
      >
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tiêu đề, kỹ năng hoặc nội dung..."
              aria-label="Tìm bài đăng tuyển thành viên"
              className="pl-9"
            />
          </div>

          <div className="md:col-span-2">
            <NativeSelect
              aria-label="Loại bài đăng"
              value={postTypeFilter}
              onChange={(e) => setPostTypeFilter(e.target.value)}
            >
              <option value="all">Mọi loại tin</option>
              <option value="seeking_group">Sinh viên tìm nhóm</option>
              <option value="recruiting_members">Nhóm tuyển thành viên</option>
            </NativeSelect>
          </div>

          <div className="md:col-span-2">
            <NativeSelect
              aria-label="Loại đồ án"
              value={projectTypeFilter}
              onChange={(e) => setProjectTypeFilter(e.target.value)}
            >
              <option value="all">Mọi loại đồ án</option>
              <option value="specialized">Đồ án chuyên ngành</option>
              <option value="graduation">Đồ án tốt nghiệp</option>
            </NativeSelect>
          </div>

          <div className="md:col-span-3">
            <NativeSelect
              aria-label="Ngành học"
              value={majorFilter}
              onChange={(e) => setMajorFilter(e.target.value)}
            >
              <option value="all">Mọi ngành học</option>
              {majors.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="md:col-span-1">
            <Button type="submit" variant="primary" className="w-full">
              Lọc
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyOpen}
              onChange={(e) => {
                const checked = e.target.checked;
                setOnlyOpen(checked);
                router.push(buildUrl({ onlyOpen: checked, page: 1 }));
              }}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
            />
            <span>Chỉ hiển thị bài đăng đang mở</span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </form>

      <Tabs defaultValue="public">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="public">
              Bảng tin công khai ({totalPosts})
            </TabsTrigger>
            {isAuthenticated && (
              <TabsTrigger value="mine">
                Bài đăng của tôi ({myPosts.length})
              </TabsTrigger>
            )}
          </TabsList>

          {isAuthenticated ? (
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Đăng bài mới</span>
            </Button>
          ) : (
            <Button asChild size="sm" variant="primary">
              <Link href="/login?next=/recruitment">Đăng nhập để đăng bài</Link>
            </Button>
          )}
        </div>

        <TabsContent value="public" className="space-y-4">
          {posts.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="Chưa có bài đăng tìm đồng đội phù hợp"
              description="Bạn có thể tạo bài đăng mới để tìm nhóm đồ án hoặc tuyển thêm thành viên cho nhóm của mình."
              action={
                isAuthenticated ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setCreateOpen(true)}
                  >
                    Đăng bài mới
                  </Button>
                ) : (
                  <Button asChild size="sm">
                    <Link href="/login?next=/recruitment">Đăng nhập</Link>
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                {posts.map((post) => renderPostCard(post, false))}
              </div>
              <Pagination
                page={page}
                pageSize={pageSize}
                totalCount={totalPosts}
                createHref={(nextPage) => buildUrl({ page: nextPage })}
              />
            </>
          )}
        </TabsContent>

        {isAuthenticated && (
          <TabsContent value="mine" className="space-y-4">
            {myPosts.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="Bạn chưa có bài đăng nào"
                description="Tạo bài đăng tìm nhóm hoặc tuyển thành viên để theo dõi trạng thái kiểm duyệt tại đây."
                action={
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setCreateOpen(true)}
                  >
                    Đăng bài mới
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {myPosts.map((post) => renderPostCard(post, true))}
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>

      {/* Create Post Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Đăng bài tìm nhóm / tuyển thành viên</DialogTitle>
            <DialogDescription>
              Bài đăng sau khi gửi sẽ ở trạng thái Chờ duyệt (pending) cho đến khi Quản trị viên phê duyệt công khai.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <ErrorSummary errors={formErrors} focusTrigger={formErrors.length} />

            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="create-postType">
                <FieldLabel required>Loại bài đăng</FieldLabel>
                <NativeSelect
                  id="create-postType"
                  value={postType}
                  onChange={(e) =>
                    setPostType(e.target.value as RecruitmentPostType)
                  }
                >
                  <option value="seeking_group">Sinh viên tìm nhóm</option>
                  <option value="recruiting_members">
                    Nhóm tuyển thành viên
                  </option>
                </NativeSelect>
              </Field>

              <Field id="create-projectType">
                <FieldLabel required>Phân hệ đồ án</FieldLabel>
                <NativeSelect
                  id="create-projectType"
                  value={projectType}
                  onChange={(e) =>
                    setProjectType(e.target.value as ProjectType)
                  }
                >
                  <option value="specialized">Đồ án chuyên ngành</option>
                  <option value="graduation">Đồ án tốt nghiệp</option>
                </NativeSelect>
              </Field>
            </div>

            {postType === "recruiting_members" && (
              <Field id="create-projectGroupId">
                <FieldLabel required>Nhóm đồ án liên kết</FieldLabel>
                {myLedGroups.length === 0 ? (
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                    Bạn chưa làm trưởng nhóm của nhóm đồ án nào.{" "}
                    <Link
                      href="/projects/new"
                      className="font-semibold underline"
                    >
                      Tạo nhóm đồ án trước
                    </Link>{" "}
                    hoặc chọn loại bài đăng &quot;Sinh viên tìm nhóm&quot;.
                  </div>
                ) : (
                  <NativeSelect
                    id="create-projectGroupId"
                    value={projectGroupId}
                    error={Boolean(fieldErrors.projectGroupId?.length)}
                    onChange={(e) => setProjectGroupId(e.target.value)}
                  >
                    <option value="">-- Chọn nhóm bạn làm trưởng nhóm --</option>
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

            <Field id="create-majorId">
              <FieldLabel>Ngành học</FieldLabel>
              <NativeSelect
                id="create-majorId"
                value={majorId}
                onChange={(e) => setMajorId(e.target.value)}
              >
                <option value="">-- Không giới hạn ngành --</option>
                {majors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <Field id="create-title">
              <FieldLabel required>Tiêu đề bài đăng</FieldLabel>
              <Input
                id="create-title"
                value={title}
                error={Boolean(fieldErrors.title?.length)}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Sinh viên Frontend React/Next.js tìm nhóm ĐACN"
                required
              />
              <FieldHint>Từ 5 đến 140 ký tự.</FieldHint>
              <FieldError>{fieldErrors.title?.[0]}</FieldError>
            </Field>

            <Field id="create-content">
              <FieldLabel required>Nội dung chi tiết</FieldLabel>
              <Textarea
                id="create-content"
                value={content}
                error={Boolean(fieldErrors.content?.length)}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Giới thiệu kỹ năng, kinh nghiệm dự án hoặc yêu cầu vị trí đang thiếu..."
                required
              />
              <FieldHint>Từ 10 đến 1500 ký tự.</FieldHint>
              <FieldError>{fieldErrors.content?.[0]}</FieldError>
            </Field>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">
                Vai trò liên quan (tối đa 10)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_ROLES.map((r) => {
                  const active = desiredRoles.includes(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleRole(r)}
                      className={`rounded-md border px-2 py-1 text-xs font-medium cursor-pointer ${
                        active
                          ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                          : "border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B]"
                      }`}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <Input
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value)}
                  placeholder="Thêm vai trò khác..."
                  aria-label="Thêm vai trò khác"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAddCustomRole}
                >
                  Thêm
                </Button>
              </div>
              {desiredRoles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {desiredRoles.map((r) => (
                    <Badge key={r} variant="primary" className="gap-1">
                      <span>{r}</span>
                      <button
                        type="button"
                        onClick={() => toggleRole(r)}
                        aria-label={`Xóa vai trò ${r}`}
                        className="cursor-pointer"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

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
                  postType === "recruiting_members" && myLedGroups.length === 0
                }
              >
                Gửi bài đăng
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Contact Author Dialog */}
      <Dialog
        open={Boolean(contactTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setContactTarget(null);
            setContactMessage("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gửi yêu cầu liên hệ</DialogTitle>
            <DialogDescription>
              Gửi lời nhắn kết nối tới {contactTarget?.authorName}. Khi được chấp nhận, phòng chat riêng sẽ được mở tại mục Tin nhắn.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleContactSubmit} className="space-y-4">
            <Field id="contact-message">
              <FieldLabel required>Lời nhắn giới thiệu</FieldLabel>
              <Textarea
                id="contact-message"
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Chào bạn, mình thấy bài đăng của bạn trên UniMate..."
                minLength={5}
                maxLength={500}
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
                Gửi yêu cầu liên hệ
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Report Post Dialog */}
      <Dialog
        open={Boolean(reportTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setReportTarget(null);
            setReportReason("");
            setReportDetails("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Báo cáo bài đăng</DialogTitle>
            <DialogDescription>
              Báo cáo nội dung spam hoặc vi phạm quy tắc cộng đồng tới quản trị viên.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReportSubmit} className="space-y-4">
            <Field id="post-report-reason">
              <FieldLabel required>Lý do báo cáo</FieldLabel>
              <Input
                id="post-report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                minLength={4}
                maxLength={120}
                required
              />
            </Field>
            <Field id="post-report-details">
              <FieldLabel>Mô tả chi tiết</FieldLabel>
              <Textarea
                id="post-report-details"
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
