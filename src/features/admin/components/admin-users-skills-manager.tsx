"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, ShieldAlert, ShieldCheck, Tag, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorSummary, Field, FieldError, FieldHint, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/shared/empty-state";
import {
  toggleSkillActiveAction,
  updateUserAccountStatusAction,
  upsertSkillAction,
} from "@/features/admin/actions";
import type { AdminUserItem } from "@/features/admin/queries";
import { formatDateVi } from "@/lib/utils/format";
import type { SkillCategory, SkillRow } from "@/types/database";

export interface AdminUsersSkillsManagerProps {
  currentAdminId: string;
  users: AdminUserItem[];
  skills: SkillRow[];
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

interface UserStatusDialogState {
  user: AdminUserItem;
  nextStatus: "active" | "suspended";
}

export function AdminUsersSkillsManager({
  currentAdminId,
  users,
  skills,
}: AdminUsersSkillsManagerProps) {
  const router = useRouter();
  const { toast } = useToast();

  // User filter & dialog state
  const [userQuery, setUserQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [userDialog, setUserDialog] = React.useState<UserStatusDialogState | null>(null);
  const [userReason, setUserReason] = React.useState("");
  const [userDialogErrors, setUserDialogErrors] = React.useState<string[]>([]);
  const [userFocusTrigger, setUserFocusTrigger] = React.useState(0);
  const [userSubmitting, setUserSubmitting] = React.useState(false);

  // Skill dialog & toggle state
  const [skillDialogOpen, setSkillDialogOpen] = React.useState(false);
  const [editingSkillId, setEditingSkillId] = React.useState<string | undefined>(undefined);
  const [skillSlug, setSkillSlug] = React.useState("");
  const [skillName, setSkillName] = React.useState("");
  const [skillCategory, setSkillCategory] = React.useState<SkillCategory>("Frontend");
  const [skillActive, setSkillActive] = React.useState(true);
  const [skillErrors, setSkillErrors] = React.useState<string[]>([]);
  const [skillFocusTrigger, setSkillFocusTrigger] = React.useState(0);
  const [skillSubmitting, setSkillSubmitting] = React.useState(false);
  const [togglingSkillId, setTogglingSkillId] = React.useState<string | null>(null);

  const filteredUsers = React.useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== "all" && u.accountStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [statusFilter, userQuery, users]);

  const openUserStatusDialog = (user: AdminUserItem, nextStatus: "active" | "suspended") => {
    setUserDialog({ user, nextStatus });
    setUserReason("");
    setUserDialogErrors([]);
  };

  const handleUserStatusSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userDialog) return;

    const trimmed = userReason.trim();
    if (trimmed.length < 4) {
      setUserDialogErrors(["Bắt buộc nhập lý do tối thiểu 4 ký tự."]);
      setUserFocusTrigger((n) => n + 1);
      return;
    }

    setUserSubmitting(true);
    setUserDialogErrors([]);
    try {
      const res = await updateUserAccountStatusAction({
        userId: userDialog.user.id,
        accountStatus: userDialog.nextStatus,
        reason: trimmed,
      });
      if (!res.ok) {
        setUserDialogErrors([res.error.message]);
        setUserFocusTrigger((n) => n + 1);
        return;
      }
      toast({
        title:
          userDialog.nextStatus === "suspended"
            ? "Đã tạm khóa tài khoản"
            : "Đã kích hoạt lại tài khoản",
        description: `Tài khoản ${userDialog.user.displayName} đã được cập nhật.`,
        variant: "success",
      });
      setUserDialog(null);
      router.refresh();
    } finally {
      setUserSubmitting(false);
    }
  };

  const openNewSkillDialog = () => {
    setEditingSkillId(undefined);
    setSkillSlug("");
    setSkillName("");
    setSkillCategory("Frontend");
    setSkillActive(true);
    setSkillErrors([]);
    setSkillDialogOpen(true);
  };

  const openEditSkillDialog = (skill: SkillRow) => {
    setEditingSkillId(skill.id);
    setSkillSlug(skill.slug);
    setSkillName(skill.name);
    setSkillCategory(skill.category);
    setSkillActive(skill.is_active);
    setSkillErrors([]);
    setSkillDialogOpen(true);
  };

  const handleSkillSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs: string[] = [];
    const normalizedSlug = skillSlug.trim().toLowerCase();
    if (!/^[a-z0-9-]{2,60}$/.test(normalizedSlug)) {
      errs.push("Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang (2–60 ký tự).");
    }
    if (skillName.trim().length < 2) {
      errs.push("Tên kỹ năng phải có ít nhất 2 ký tự.");
    }
    if (errs.length > 0) {
      setSkillErrors(errs);
      setSkillFocusTrigger((n) => n + 1);
      return;
    }

    setSkillSubmitting(true);
    setSkillErrors([]);
    try {
      const res = await upsertSkillAction({
        ...(editingSkillId ? { id: editingSkillId } : {}),
        slug: normalizedSlug,
        name: skillName.trim(),
        category: skillCategory,
        isActive: skillActive,
      });
      if (!res.ok) {
        const fieldMsgs = Object.values(res.error.fieldErrors ?? {}).flat();
        setSkillErrors(fieldMsgs.length > 0 ? fieldMsgs : [res.error.message]);
        setSkillFocusTrigger((n) => n + 1);
        return;
      }
      toast({
        title: editingSkillId ? "Đã cập nhật kỹ năng" : "Đã thêm kỹ năng mới",
        description: `${res.data.name} (${res.data.category}) đã được lưu vào danh mục chuẩn hóa.`,
        variant: "success",
      });
      setSkillDialogOpen(false);
      router.refresh();
    } finally {
      setSkillSubmitting(false);
    }
  };

  const handleToggleSkillActive = async (skill: SkillRow, isActive: boolean) => {
    setTogglingSkillId(skill.id);
    try {
      const res = await toggleSkillActiveAction({ skillId: skill.id, isActive });
      if (!res.ok) {
        toast({
          title: "Không thể cập nhật kỹ năng",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: `Đã cập nhật ${skill.name}`,
        description: isActive
          ? "Kỹ năng đã được bật cho hệ thống gợi ý và hồ sơ."
          : "Kỹ năng đã tạm ẩn khỏi hệ thống gợi ý.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setTogglingSkillId(null);
    }
  };

  return (
    <>
      <Tabs defaultValue="users" className="space-y-4">
        <TabsList aria-label="Người dùng và kỹ năng">
          <TabsTrigger value="users">
            <Users className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Tài khoản ({users.length})</span>
          </TabsTrigger>
          <TabsTrigger value="skills">
            <Tag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Kỹ năng ({skills.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <Card>
            <CardHeader className="pb-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem]">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    aria-label="Tìm kiếm người dùng"
                    placeholder="Tìm tên hoặc email"
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <div>
                  <NativeSelect
                    aria-label="Lọc theo trạng thái tài khoản"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">Tất cả trạng thái</option>
                    <option value="active">Đang hoạt động</option>
                    <option value="suspended">Tạm khóa</option>
                    <option value="deletion_requested">Yêu cầu xóa</option>
                  </NativeSelect>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredUsers.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="Không tìm thấy tài khoản nào"
                />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full min-w-[500px] text-left text-sm">
                    <thead className="border-b border-border bg-bg text-xs text-text-secondary">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">Người dùng</th>
                        <th className="px-3 py-2.5 font-semibold">Vai trò</th>
                        <th className="px-3 py-2.5 font-semibold">Trạng thái</th>
                        <th className="px-3 py-2.5 font-semibold">Ngày tham gia</th>
                        <th className="px-3 py-2.5 font-semibold">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-surface">
                      {filteredUsers.map((user) => {
                        const isSelf = user.id === currentAdminId;
                        return (
                          <tr key={user.id}>
                            <td className="px-3 py-2.5">
                              <p className="font-medium text-text-primary">{user.displayName}</p>
                              <p className="text-xs text-text-secondary">
                                {user.email ?? "Email không hiển thị"}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge variant={user.role === "admin" ? "primary" : "secondary"}>
                                {user.role === "admin" ? "Quản trị viên" : "Sinh viên"}
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge
                                variant={
                                  user.accountStatus === "active"
                                    ? "success"
                                    : user.accountStatus === "suspended"
                                      ? "error"
                                      : "warning"
                                }
                              >
                                {user.accountStatus === "active"
                                  ? "Hoạt động"
                                  : user.accountStatus === "suspended"
                                    ? "Tạm khóa"
                                    : "Yêu cầu xóa"}
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5 text-xs text-text-secondary">
                              <p>{formatDateVi(user.createdAt)}</p>
                              <p className="mt-0.5">{user.onboardingCompleted ? "Hồ sơ hoàn tất" : "Hồ sơ chưa hoàn tất"}</p>
                            </td>
                            <td className="px-3 py-2.5">
                              {isSelf ? (
                                <span className="text-xs text-text-secondary">Tài khoản hiện tại</span>
                              ) : user.accountStatus === "active" ? (
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => openUserStatusDialog(user, "suspended")}
                                >
                                  <ShieldAlert
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  <span>Khóa</span>
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openUserStatusDialog(user, "active")}
                                >
                                  <ShieldCheck
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  <span>Mở khóa</span>
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="skills">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Danh mục kỹ năng</CardTitle>
              <Button size="sm" onClick={openNewSkillDialog}>
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Thêm kỹ năng</span>
              </Button>
            </CardHeader>
            <CardContent>
              {skills.length === 0 ? (
                <EmptyState
                  icon={Tag}
                  title="Chưa có kỹ năng nào"
                  actionLabel="Thêm kỹ năng đầu tiên"
                  onAction={openNewSkillDialog}
                />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full min-w-[410px] text-left text-sm">
                    <thead className="border-b border-border bg-bg text-xs text-text-secondary">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">Tên kỹ năng</th>
                        <th className="px-3 py-2.5 font-semibold">Phân nhóm</th>
                        <th className="px-3 py-2.5 font-semibold">Trạng thái</th>
                        <th className="px-3 py-2.5 font-semibold">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-surface">
                      {skills.map((skill) => (
                        <tr key={skill.id}>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-text-primary">{skill.name}</p>
                            <p className="font-mono text-xs text-text-secondary">{skill.slug}</p>
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant="outline">{skill.category}</Badge>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <Switch
                                checked={skill.is_active}
                                disabled={togglingSkillId === skill.id}
                                aria-label={`Bật hoặc tắt kỹ năng ${skill.name}`}
                                onCheckedChange={(checked) =>
                                  void handleToggleSkillActive(skill, Boolean(checked))
                                }
                              />
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditSkillDialog(skill)}
                            >
                              Chỉnh sửa
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Account Status Dialog */}
      <Dialog
        open={Boolean(userDialog)}
        onOpenChange={(open) => {
          if (!open) setUserDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {userDialog?.nextStatus === "suspended"
                ? "Tạm khóa tài khoản"
                : "Kích hoạt lại tài khoản"}
            </DialogTitle>
            <DialogDescription>
              Tài khoản{" "}
              <span className="font-medium text-text-primary">
                {userDialog?.user.displayName}
              </span>
              . Lý do sẽ được lưu vào nhật ký.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUserStatusSubmit} className="mt-4 space-y-4">
            <ErrorSummary errors={userDialogErrors} focusTrigger={userFocusTrigger} />

            <Field id="user-status-reason">
              <FieldLabel required>Lý do cập nhật</FieldLabel>
              <Textarea
                id="user-status-reason"
                value={userReason}
                onChange={(e) => setUserReason(e.target.value)}
                placeholder="Ví dụ: Gửi tin nhắn rác."
                maxLength={500}
                error={userDialogErrors.length > 0}
              />
              <FieldError>{userDialogErrors[0]}</FieldError>
            </Field>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setUserDialog(null)}
                disabled={userSubmitting}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant={userDialog?.nextStatus === "suspended" ? "destructive" : "primary"}
                loading={userSubmitting}
              >
                Xác nhận
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Upsert Skill Dialog */}
      <Dialog open={skillDialogOpen} onOpenChange={setSkillDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingSkillId ? "Cập nhật kỹ năng" : "Thêm kỹ năng mới"}
            </DialogTitle>
            <DialogDescription>
              Chuẩn hóa slug và tên kỹ năng dùng cho hồ sơ sinh viên và yêu cầu của nhóm đồ án.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSkillSubmit} className="mt-4 space-y-4">
            <ErrorSummary errors={skillErrors} focusTrigger={skillFocusTrigger} />

            <Field id="skill-name">
              <FieldLabel required>Tên kỹ năng</FieldLabel>
              <Input
                id="skill-name"
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                placeholder="Ví dụ: Next.js"
                maxLength={80}
              />
            </Field>

            <Field id="skill-slug">
              <FieldLabel required>Slug chuẩn hóa</FieldLabel>
              <Input
                id="skill-slug"
                value={skillSlug}
                onChange={(e) => setSkillSlug(e.target.value)}
                placeholder="Ví dụ: nextjs"
                maxLength={60}
              />
              <FieldHint>Chỉ dùng chữ thường không dấu, số và dấu gạch ngang.</FieldHint>
            </Field>

            <Field id="skill-category">
              <FieldLabel required>Nhóm kỹ năng</FieldLabel>
              <NativeSelect
                id="skill-category"
                value={skillCategory}
                onChange={(e) => setSkillCategory(e.target.value as SkillCategory)}
              >
                {SKILL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <label className="inline-flex items-center gap-2 text-sm text-text-primary cursor-pointer">
              <Checkbox
                checked={skillActive}
                onCheckedChange={(checked) => setSkillActive(Boolean(checked))}
              />
              <span>Kích hoạt ngay trong danh mục chọn kỹ năng</span>
            </label>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setSkillDialogOpen(false)}
                disabled={skillSubmitting}
              >
                Hủy
              </Button>
              <Button type="submit" variant="primary" loading={skillSubmitting}>
                Lưu kỹ năng
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
