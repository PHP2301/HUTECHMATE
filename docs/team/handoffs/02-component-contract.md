# UniMate — Component Contract (Handoff 02)

Tài liệu giao diện UI/UX và hợp đồng component dùng chung cho **Member 03** và **Member 04** trong Wave 2.

## 1. Design Tokens & Motion Utilities

### CSS Variables (`src/app/globals.css`)
- `--color-bg`: `#F8FAFC`
- `--color-surface`: `#FFFFFF`
- `--color-primary`: `#2563EB`
- `--color-primary-hover`: `#1D4ED8`
- `--color-text-primary`: `#0F172A`
- `--color-text-secondary`: `#64748B`
- `--color-border`: `#E2E8F0`
- `--color-success`: `#15803D`
- `--color-warning`: `#B45309`
- `--color-error`: `#DC2626`

### Motion Classes (`src/styles/motion.css`)
Tất cả animation chỉ dùng `transform`/`opacity` (100–350ms) và tự động tắt khi `prefers-reduced-motion: reduce`:
- `motion-safe:fade-in`
- `motion-safe:fade-up`
- `motion-safe:slide-in` / `motion-safe:slide-out`
- `motion-safe:slide-in-left` / `motion-safe:slide-out-left`
- `motion-safe:scale-in`
- `motion-safe:accordion-open` / `motion-safe:accordion-close`
- `motion-safe:loading-pulse`

### `PageTransition` (`@/components/motion/page-transition`)
```ts
export interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}
```
Dùng bọc ngoài nội dung chính của từng trang trong `(app)` hoặc `(admin)`.

---

## 2. UI Primitives (`@/components/ui/*`)

### `Button` (`@/components/ui/button`)
- Exports: `Button`, `ButtonProps`, `buttonVariants`
- Variants: `"primary" | "secondary" | "outline" | "ghost" | "destructive"`
- Sizes: `"sm" | "md" | "lg" | "icon"` (mobile touch target tối thiểu 44px)
- Props bổ sung: `loading?: boolean`, `asChild?: boolean`
- Lưu ý: Mặc định `type="button"` để tránh submit form ngoài ý muốn; form submit cần truyền `type="submit"`.

```tsx
<Button type="submit" variant="primary" loading={isSubmitting}>
  Lưu thay đổi
</Button>
```

### `Input`, `Textarea`, `Label`
- `@/components/ui/input`: `Input`, `InputProps` (`error?: boolean`)
- `@/components/ui/textarea`: `Textarea`, `TextareaProps` (`error?: boolean`, mặc định `rows = 4`)
- `@/components/ui/label`: `Label`, `LabelProps` (`required?: boolean`)

### `Field` & `ErrorSummary` (`@/components/ui/field`)
- Exports: `Field`, `FieldLabel`, `FieldHint`, `FieldError`, `ErrorSummary`, `useFieldIds`
- `Field`: Tự động sinh `id`, `hintId`, `errorId` qua context cho các phần tử con.
- `ErrorSummary`:
```ts
export interface ErrorSummaryItem {
  field?: string;
  message: string;
}
export interface ErrorSummaryProps {
  title?: string;
  errors: Array<string | ErrorSummaryItem>;
  focusTrigger?: number; // Tăng giá trị khi submit thất bại để tự focus vào role="alert"
  className?: string;
}
```

```tsx
<ErrorSummary errors={summaryErrors} focusTrigger={submitCount} />
<Field id="title">
  <FieldLabel required>Tên nhóm</FieldLabel>
  <Input id="title" aria-describedby="title-hint title-error" error={Boolean(err)} />
  <FieldHint>Tối đa 120 ký tự.</FieldHint>
  <FieldError>{err}</FieldError>
</Field>
```

### `Select` & `NativeSelect` (`@/components/ui/select`)
- Radix Select exports: `Select`, `SelectGroup`, `SelectValue`, `SelectTrigger` (`error?: boolean`), `SelectContent`, `SelectLabel`, `SelectItem`, `SelectSeparator`.
- Native HTML select wrapper cho `react-hook-form` `register()`: `NativeSelect`, `NativeSelectProps` (`error?: boolean`).

### `Checkbox`, `Switch`, `Separator`
- `@/components/ui/checkbox`: `Checkbox`, `CheckboxProps` (Radix Checkbox)
- `@/components/ui/switch`: `Switch`, `SwitchProps` (Radix Switch)
- `@/components/ui/separator`: `Separator`, `SeparatorProps` (Radix Separator)

### `Card`, `Badge`, `Skeleton`, `Progress`, `Tabs`
- `@/components/ui/card`: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`
- `@/components/ui/badge`: `Badge`, `BadgeProps`, `badgeVariants` (`default | primary | secondary | success | warning | error | outline`)
- `@/components/ui/skeleton`: `Skeleton`, `SkeletonProps`
- `@/components/ui/progress`: `Progress`, `ProgressProps` (`value?: number`, `max?: number`, `variant?: "primary" | "success" | "warning"`)
- `@/components/ui/tabs`: `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`

### `Dialog`, `DropdownMenu`, `Sheet`
- `@/components/ui/dialog`: `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogClose`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`
- `@/components/ui/dropdown-menu`: `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuGroup`, `DropdownMenuPortal`, `DropdownMenuSub`, `DropdownMenuRadioGroup`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent`, `DropdownMenuContent`, `DropdownMenuItem` (`destructive?: boolean`), `DropdownMenuCheckboxItem`, `DropdownMenuLabel`, `DropdownMenuSeparator`
- `@/components/ui/sheet`: `Sheet`, `SheetTrigger`, `SheetClose`, `SheetPortal`, `SheetOverlay`, `SheetContent` (`side?: "left" | "right"`), `SheetTitle`, `SheetDescription`

### `ToastProvider` & `useToast` (`@/components/ui/toast`)
- `AppShell` và `AdminShell` đã bọc sẵn `ToastProvider`.
- Ở các trang auth/public ngoài shell, có thể bọc thêm `ToastProvider` nếu cần.
```tsx
const { toast } = useToast();
toast({
  title: "Đã gửi yêu cầu tham gia",
  description: "Trưởng nhóm sẽ xem xét yêu cầu của bạn.",
  variant: "success", // "default" | "success" | "warning" | "error"
});
```

---

## 3. Layout Shells (`@/components/layout/*`)

- `BrandMark` (`@/components/layout/brand-mark`): Logo hình học + chữ UniMate (`href?: string`, `compact?: boolean`, `subtitle?: string`).
- `PublicHeader` (`@/components/layout/public-header`): Header cho trang công khai (`isAuthenticated?: boolean`).
- `AppSidebar` & `MobileSidebarDrawer` (`@/components/layout/app-sidebar`): Sidebar điều hướng `(app)` với `user: AuthenticatedContext | null`.
- `AppShell` (`@/components/layout/app-shell`): Wrapper cho `src/app/(app)/layout.tsx`. Tự thích ứng khi `user === null` (hiển thị `PublicHeader` trên các route công khai `/courses`, `/projects`, `/recruitment`).
- `AdminShell` (`@/components/layout/admin-shell`): Wrapper cho `src/app/(admin)/layout.tsx` (`user?: AuthenticatedContext | null`).

---

## 4. Shared Domain Components (`@/components/shared/*`)

### `PageHeader` (`@/components/shared/page-header`)
```ts
export interface BreadcrumbItem {
  label: string;
  href?: string;
}
export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  className?: string;
}
```

### `EmptyState` (`@/components/shared/empty-state`)
```ts
export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  className?: string;
}
```

### `ErrorState` (`@/components/shared/error-state`)
```ts
export interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryHref?: string;
  retryLabel?: string;
  className?: string;
}
```

### `StatusPill` (`@/components/shared/status-pill`)
```ts
export interface StatusPillProps {
  status?: KnownStatus | string;
  label?: string;
  variant?: BadgeProps["variant"];
  className?: string;
}
```
Hỗ trợ sẵn toàn bộ enum của hệ thống (`pending`, `approved`, `rejected`, `hidden`, `recruiting`, `target_reached` -> `"Đã đạt sĩ số đề xuất"`, `full`, `closed`, `cancelled`, `accepted`, `withdrawn`, `reviewing`, `resolved`, `dismissed`, `accelerate`, `retake`, `improve`, `specialized`, `graduation`, `seeking_group`, `recruiting_members`).

### `SkillTag` (`@/components/shared/skill-tag`)
```ts
export interface SkillTagProps {
  name: string;
  level?: SkillRequirementLevel; // "required" | "preferred"
  matched?: boolean;
  onRemove?: () => void;
  className?: string;
}
```

### `Pagination` (`@/components/shared/pagination`)
```ts
export interface PaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange?: (page: number) => void;
  createHref?: (page: number) => string; // Dùng cho Server Component Link pagination
  className?: string;
}
```

### `CourseRowCard` (`@/components/shared/course-row-card`)
```ts
export interface CourseRowCardProps {
  course: CourseListItem;
  viewHref?: string;
  createHref?: string;
  className?: string;
}
```
Tự động điều hướng học phần có `linkedProjectType !== null` (`CMP436`, `CMP497`) sang `/projects/new?type=...`.

### `StudyGroupCard` (`@/components/shared/study-group-card`)
```ts
export interface StudyGroupCardProps {
  group: StudyGroupListItem;
  href?: string;
  onJoin?: (groupId: string) => void;
  joining?: boolean;
  className?: string;
}
```
Hiển thị thanh tiến độ sĩ số và nhãn `"Đã đạt sĩ số đề xuất"` khi `memberCount >= targetSize` hoặc `operationalStatus === "target_reached"`.

### `ProjectGroupCard` (`@/components/shared/project-group-card`)
```ts
export interface ProjectGroupCardProps {
  group: ProjectGroupListItem;
  href?: string;
  className?: string;
}
```
Hiển thị tối đa 2 dòng tóm tắt, tối đa 4 kỹ năng (`+N` nếu nhiều hơn), và `Phù hợp {matchScore}%` hoặc `"Chưa đủ dữ liệu"` khi `matchScore === null`.
