"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, ShieldBan, ShieldCheck, Tags, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorSummary, Field, FieldError, FieldLabel } from "@/components/ui/field";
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
import type { SkillCategory, SkillRow } from "@/types/database";

export interface UsersAndSkillsClientProps {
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

export function UsersAndSkillsClient({
  currentAdminId,
  users,
  skills,
}: UsersAndSkillsClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [userSearch, setUserSearch] = React.useState("");
  const [statusModalUser, setStatusModalUser] = React.useState<AdminUserItem | null>(null);
  const [statusReason, setStatusReason] = React.useState("");
  const [statusErrors, setStatusErrors] = React.useState<string[]>([]);
  const [statusBusy, setStatusBusy] = React.useState(false);

  const [skillDialogOpen, setSkillDialogOpen] = React.useState(false);
  const [editingSkill, setEditingSkill] = React.useState<SkillRow | null>(null);
  const [skillSlug, setSkillSlug] = React.useState("");
  const [skillName, setSkillName] = React.useState("");
  const [skillCategory, setSkillCategory] = React.useState<SkillCategory>("Frontend");
  const [skillActive, setSkillActive] = React.useState(true);
  const [skillErrors, setSkillErrors] = React.useState<string[]>([]);
  const [skillBusy, setSkillBusy] = React.useState(false);

  const filteredUsers = React.useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        (u.email?.toLowerCase().includes(q) ?? false),
    );
  }, [users, userSearch]);

  const handleOpenStatusModal = (user: AdminUserItem) => {
    setStatusModalUser(user);
    setStatusReason("");
    setStatusErrors([]);
  };

  const handleSubmitAccountStatus = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!statusModalUser) return;
    if (statusReason.trim().length < 4) {
      setStatusErrors(["Bắt buộc nhập lý do tối thiểu 4 ký tự."]);
      return;
    }

    const nextStatus = statusModalUser.accountStatus === "suspended" ? "active" : "suspended";
    setStatusBusy(true);
    setStatusErrors([]);
    try {
      const res = await updateUserAccountStatusAction({
        userId: statusModalUser.id,
        accountStatus: nextStatus,
        reason: statusReason.trim(),
      });
      if (!res.ok) {
        setStatusErrors([res.error.message]);
        return;
      }
      toast({
        title: nextStatus === "suspended" ? "Đã tạm khóa tài khoản" : "Đã mở khóa tài khoản",
        description: `Tài khoản ${statusModalUser.displayName} đã được cập nhật.`,
        variant: "success",
      });
      setStatusModalUser(null);
      router.refresh();
    } finally {
      setStatusBusy(false);
    }
  };

  const openSkillModal = (skill?: SkillRow) => {
    if (skill) {
      setEditingSkill(skill);
      setSkillSlug(skill.slug);
      setSkillName(skill.name);
      setSkillCategory(skill.category);
      setSkillActive(skill.is_active);
    } else {
      setEditingSkill(null);
      setSkillSlug("");
      setSkillName("");
      setSkillCategory("Frontend");
      setSkillActive(true);
    }
    setSkillErrors([]);
    setSkillDialogOpen(true);
  };

  const handleSaveSkill = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSkillBusy(true);
    setSkillErrors([]);
    try {
      const res = await upsertSkillAction({
        ...(editingSkill ? { id: editingSkill.id } : {}),
        slug: skillSlug.trim().toLowerCase(),
        name: skillName.trim(),
        category: skillCategory,
        isActive: skillActive,
      });
      if (!res.ok) {
        setSkillErrors([res.error.message]);
        return;
      }
      toast({
        title: editingSkill ? "Đã cập nhật kỹ năng" : "Đã thêm kỹ năng mới",
        description: `${res.data.name} (${res.data.category})`,
        variant: "success",
      });
      setSkillDialogOpen(false);
      router.refresh();
    } finally {
      setSkillBusy(false);
    }
  };

  const handleToggleSkill = async (skillId: string, isActive: boolean) => {
    const res = await toggleSkillActiveAction({ skillId, isActive });
    if (!res.ok) {
      toast({
        title: "Không thể cập nhật kỹ năng",
        description: res.error.message,
        variant: "error",
      });
      return;
    }
    toast({
      title: isActive ? "Đã kích hoạt kỹ năng" : "Đã vô hiệu hóa kỹ năng",
      variant: "success",
    });
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">
            <Users className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Tài khoản ({users.length})</span>
          </TabsTrigger>
          <TabsTrigger value="skills">
            <Tags className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Danh mục kỹ năng ({skills.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base">Danh sách người dùng</CardTitle>
              <div className="w-full sm:w-72">
                <Input
                  aria-label="Tìm tài khoản theo tên hoặc email"
                  placeholder="Tìm theo tên hiển thị hoặc email..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent>
              {filteredUsers.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="Không tìm thấy người dùng"
                  description="Thử thay đổi từ khóa tìm kiếm."
                />
              ) : (
                <div className="divide-y divide-border">
                  {filteredUsers.map((u) => {
                    const isSelf = u.id === currentAdminId;
                    const isSuspended = u.accountStatus === "suspended";
                    return (
                      <div
                        key={u.id}
                        className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-text-primary">{u.displayName}</p>
                            <Badge variant={u.role === "admin" ? "primary" : "secondary"}>
                              {u.role === "admin" ? "Quản trị viên" : "Sinh viên"}
                            </Badge>
                            <Badge
                              variant={
                                u.accountStatus === "active"
                                  ? "success"
                                  : u.accountStatus === "suspended"
                                    ? "error"
                                    : "warning"
                              }
                            >
                              {u.accountStatus === "active"
                                ? "Hoạt động"
                                : u.accountStatus === "suspended"
                                  ? "Đã khóa"
                                  : "Yêu cầu xóa"}
                            </Badge>
                          </div>
                          {u.email && <p className="text-xs text-text-secondary">{u.email}</p>}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            size="sm"
                            variant={isSuspended ? "outline" : "destructive"}
                            disabled={isSelf}
                            onClick={() => handleOpenStatusModal(u)}
                          >
                            {isSuspended ? (
                              <>
                                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                                Mở khóa
                              </>
                            ) : (
                              <>
                                <ShieldBan className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                                Tạm khóa
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="skills" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Kỹ năng chuẩn hóa (Skill Matching)</CardTitle>
                <p className="text-xs text-text-secondary">
                  Chỉ kỹ năng đang kích hoạt (is_active = true) được tính vào điểm gợi ý nhóm đồ án.
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => openSkillModal()}>
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Thêm kỹ năng
              </Button>
            </CardHeader>
            <CardContent>
              {skills.length === 0 ? (
                <EmptyState
                  icon={Tags}
                  title="Chưa có kỹ năng nào"
                  description="Thêm kỹ năng chuẩn hóa để sinh viên và trưởng nhóm gắn thẻ."
                />
              ) : (
                <div className="divide-y divide-border">
                  {skills.map((skill) => (
                    <div
                      key={skill.id}
                      className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-text-primary">{skill.name}</span>
                        <Badge variant="outline">{skill.category}</Badge>
                        <span className="font-mono text-xs text-text-secondary">{skill.slug}</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openSkillModal(skill)}
                        >
                          Sửa
                        </Button>
                        <Switch
                          aria-label={`Kích hoạt kỹ năng ${skill.name}`}
                          checked={skill.is_active}
                          onCheckedChange={(checked) => void handleToggleSkill(skill.id, checked)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Account Status Dialog */}
      <Dialog
        open={Boolean(statusModalUser)}
        onOpenChange={(open) => {
          if (!open) setStatusModalUser(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {statusModalUser?.accountStatus === "suspended"
                ? "Mở khóa tài khoản"
                : "Tạm khóa tài khoản"}
            </DialogTitle>
            <DialogDescription>
              Tài khoản: {statusModalUser?.displayName}. Mọi thao tác thay đổi trạng thái được ghi vào nhật ký kiểm duyệt.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitAccountStatus} className="mt-4 space-y-4">
            <ErrorSummary errors={statusErrors} />
            <Field id="account-status-reason">
              <FieldLabel required>Lý do thao tác</FieldLabel>
              <Textarea
                id="account-status-reason"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Nhập lý do khóa hoặc mở khóa tài khoản..."
                maxLength={500}
                error={statusErrors.length > 0}
              />
              <FieldError>{statusErrors[0]}</FieldError>
            </Field>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStatusModalUser(null)}>
                Hủy
              </Button>
              <Button type="submit" variant="destructive" loading={statusBusy}>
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
              {editingSkill ? "Chỉnh sửa kỹ năng" : "Thêm kỹ năng mới"}
            </DialogTitle>
            <DialogDescription>
              Khai báo kỹ năng chuẩn hóa cho hồ sơ sinh viên và yêu cầu nhóm đồ án.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSkill} className="mt-4 space-y-4">
            <ErrorSummary errors={skillErrors} />
            <Field id="skill-name">
              <FieldLabel required>Tên kỹ năng</FieldLabel>
              <Input
                id="skill-name"
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                placeholder="Ví dụ: Next.js"
              />
            </Field>
            <Field id="skill-slug">
              <FieldLabel required>Slug (chữ thường, gạch ngang)</FieldLabel>
              <Input
                id="skill-slug"
                value={skillSlug}
                onChange={(e) => setSkillSlug(e.target.value)}
                placeholder="nextjs"
              />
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
            <DialogFooter>
              <Button variant="outline" onClick={() => setSkillDialogOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" variant="primary" loading={skillBusy}>
                Lưu kỹ năng
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
