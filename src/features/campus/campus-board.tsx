"use client";

import { useState, useTransition, type FormEvent } from "react";
import { CampusMap } from "@/features/market/social";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CalendarPlus,
  Check,
  CodeXml,
  FileText,
  LibraryBig,
  LockKeyhole,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { CampusHeader } from "@/components/shared/campus-header";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { matchesVietnameseQuery } from "@/lib/security/vietnamese";
import { cn } from "@/lib/utils/cn";
import { changeCampusItem } from "./actions";
import { calendarFile, type CampusItem, type CampusKind, type CourseOption } from "./model";

interface BoardProps {
  items: CampusItem[];
  courses: CourseOption[];
  kind: CampusKind;
  initialCourse: string;
  ready: boolean;
  review: boolean;
  role?: "student" | "admin";
  today: string;
}

const visibilityLabels = {
  reference: "Tham khảo",
  private: "Riêng tư",
  pending: "Chờ duyệt",
  published: "Cộng đồng",
  rejected: "Bị từ chối",
  deadline: "Hạn tuyển đồ án",
};

function saveCalendar(item: CampusItem) {
  const content = calendarFile(item, window.location.origin);
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "unimate-" + item.date + ".ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function CampusBoard({
  items,
  courses,
  kind,
  role,
  today,
  initialCourse,
  ready,
  review,
}: BoardProps) {
  const resources = kind === "resources";
  const [query, setQuery] = useState("");
  const [course, setCourse] = useState(initialCourse);
  const [tab, setTab] = useState(review ? "pending" : "all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const { toast } = useToast();
  const pageSize = 5;
  const createLabel = resources ? "Thêm tài liệu" : "Thêm sự kiện";
  const tabs: Array<readonly [string, string]> = [
    ["all", resources ? "Tất cả" : "Sắp tới"],
    ...(resources
      ? []
      : ([
          ["deadline", "Hạn tuyển"],
          ["past", "Đã qua"],
        ] as const)),
    ...(role ? ([["mine", "Của tôi"]] as const) : []),
    ...(role === "admin" ? ([["pending", "Chờ duyệt"]] as const) : []),
  ];

  const results = items.filter((item) => {
    if (course && item.course?.id !== course) return false;
    if (
      !matchesVietnameseQuery(
        [item.title, item.course?.name, item.course?.code, item.url].join(" "),
        query,
      )
    )
      return false;
    if (tab === "mine") return item.mine;
    if (tab === "pending") return item.visibility === "pending";
    if (tab === "deadline") return item.visibility === "deadline";
    if (item.visibility === "rejected") return false;
    if (!item.mine && item.visibility === "pending") return false;
    if (tab === "past") return item.date && item.date < today;
    return !item.date || item.date >= today;
  });
  const current = Math.max(1, Math.min(page, Math.ceil(results.length / pageSize)));
  const courseOptions = courses.map((c) => (
    <option key={c.id} value={c.id}>
      {c.code} · {c.name}
    </option>
  ));

  function save(input: unknown, message: string, creating = false) {
    setError("");
    start(async () => {
      let problem;
      try {
        problem = await changeCampusItem(input);
      } catch {
        problem = "Chưa kết nối được. Vui lòng thử lại.";
      }
      if (problem) {
        if (creating) setError(problem);
        else toast({ title: problem, variant: "error" });
        return;
      }
      if (creating) {
        setOpen(false);
        setTab("mine");
        setQuery("");
        setPage(1);
        setCourse("");
      }
      toast({ title: message, variant: "success" });
    });
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const share = values.has("share");
    save(
      {
        kind,
        share,
        title: values.get("title"),
        url: values.get("url"),
        courseId: values.get("courseId"),
        date: values.get("date"),
        venue: values.get("venue") || undefined,
      },
      share ? "Đã gửi duyệt" : "Đã lưu riêng tư",
      true,
    );
  }

  return (
    <div className="space-y-5">
      <CampusHeader
        icon={resources ? LibraryBig : CalendarDays}
        title={resources ? "Tài liệu" : "Sự kiện"}
        detail={
          resources
            ? "Tra cứu tài liệu và mã nguồn theo học phần."
            : "Theo dõi hội thảo, cuộc thi và hạn tuyển nhóm đồ án."
        }
      >
        {role ? (
          <Button
            size="sm"
            className="rounded-xl"
            disabled={!ready}
            onClick={() => {
              setError("");
              setOpen(true);
            }}
            aria-label={createLabel}
          >
            <Plus className="size-4" aria-hidden />
            <span>
              Thêm<span className="hidden sm:inline">{resources ? " tài liệu" : " sự kiện"}</span>
            </span>
          </Button>
        ) : (
          <Button size="sm" asChild>
            <Link href={"/login?next=/" + kind}>Đăng nhập</Link>
          </Button>
        )}
      </CampusHeader>
      {!resources && <CampusMap/>}
      {!ready && (
        <p role="status" className="text-sm text-warning">
          Chưa tải đủ dữ liệu. Vui lòng thử lại sau.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-60">
          <Search
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
            aria-hidden
          />
          <Input
            className="pl-9"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label={resources ? "Tìm tài liệu" : "Tìm sự kiện"}
            placeholder={resources ? "Tên tài liệu, mã môn hoặc nguồn…" : "Tên sự kiện hoặc nhóm đồ án…"}
          />
        </div>
        {resources && (
          <div className="w-full sm:w-72">
            <NativeSelect
              value={course}
              aria-label="Chọn học phần"
              onChange={(e) => {
                setCourse(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả học phần</option>
              {courseOptions}
            </NativeSelect>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 border-b border-border sm:gap-x-7">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={tab === id}
            type="button"
            onClick={() => {
              setTab(id);
              setPage(1);
            }}
            className={cn(
              "min-h-11 cursor-pointer border-b-2 text-xs font-semibold sm:text-sm",
              tab === id
                ? "border-primary text-primary"
                : "border-transparent text-text-secondary hover:text-primary",
            )}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto hidden text-xs text-text-secondary sm:block" aria-live="polite">
          {results.length} kết quả
        </span>
      </div>
      <div className="space-y-3">
        {results.slice((current - 1) * pageSize, current * pageSize).map((item) => {
          const internal = item.visibility === "deadline";
          const host = internal ? "UniMate" : new URL(item.url).hostname;
          const canRemove =
            item.mine || (role === "admin" && !internal && item.visibility !== "reference");
          const ResourceIcon = host.includes("github.com") ? CodeXml : FileText;
          return (
            <article
              key={item.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:gap-5 sm:px-5"
            >
              {item.date ? (
                <time
                  dateTime={item.date}
                  title={item.date}
                  className="grid w-14 shrink-0 overflow-hidden rounded-xl border border-border text-center font-bold"
                >
                  <span className="bg-primary py-1 text-[10px] text-on-primary">
                    Th. {Number(item.date.slice(5, 7))}
                  </span>
                  <span className="py-1 text-xl">{item.date.slice(-2)}</span>
                </time>
              ) : (
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-subtle text-primary sm:size-13">
                  <ResourceIcon aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1 basis-40 space-y-1 wrap-anywhere">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-text-secondary">
                  {item.course && (
                    <Link
                      className="font-bold text-primary hover:underline"
                      href={"/courses/" + item.course.id}
                    >
                      {item.course.code}
                    </Link>
                  )}
                  {item.date && (
                    <span className="font-semibold text-primary">{item.date.slice(0, 4)}</span>
                  )}
                  {item.visibility === "private" && <LockKeyhole className="size-3" aria-hidden />}
                  {visibilityLabels[item.visibility]}
                </div>
                <h2 className="text-sm font-semibold leading-snug tracking-tight sm:text-base">
                  {internal ? (
                    <Link href={item.url} className="hover:text-primary">
                      {item.title}
                    </Link>
                  ) : (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="hover:text-primary"
                    >
                      {item.title}
                    </a>
                  )}
                </h2>
                <p className="text-xs text-text-secondary">
                  {item.course && item.course.name + " · "}
                  {internal ? <strong>{host}</strong> : host}
                </p>
                {item.venue && <CampusMap venue={item.venue}/>}
              </div>
              <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
                {role === "admin" && item.visibility === "pending" && (
                  <>
                    <Button
                      disabled={pending}
                      size="sm"
                      onClick={() => save({ kind: "published", id: item.id }, "Đã duyệt")}
                    >
                      <Check className="size-4" aria-hidden />
                      Duyệt
                    </Button>
                    <Button
                      disabled={pending}
                      size="sm"
                      variant="outline"
                      onClick={() => save({ kind: "rejected", id: item.id }, "Đã từ chối")}
                    >
                      <X className="size-4" aria-hidden />
                      Từ chối
                    </Button>
                  </>
                )}
                {canRemove && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={"Xóa " + item.title}
                    className="text-text-secondary"
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm("Xóa “" + item.title + "” khỏi UniMate?"))
                        save({ kind: "remove", id: item.id }, "Đã xóa");
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                )}
                {item.date && (
                  <Button variant="outline" size="sm" onClick={() => saveCalendar(item)}>
                    <CalendarPlus className="size-4" aria-hidden />
                    Tải lịch
                  </Button>
                )}
                <Button variant="secondary" className="rounded-xl text-primary" size="icon" asChild>
                  {internal ? (
                    <Link href={item.url} aria-label={"Xem nhóm " + item.title}>
                      <ArrowUpRight className="size-5" />
                    </Link>
                  ) : (
                    <a
                      aria-label={"Mở " + item.title}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                    >
                      <ArrowUpRight className="size-5" />
                    </a>
                  )}
                </Button>
              </div>
            </article>
          );
        })}
        {results.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border-strong bg-surface px-4 py-10 text-center text-sm text-text-secondary">
            <p>
              {query || course
                ? "Không có kết quả phù hợp."
                : resources
                  ? "Chưa có tài liệu ở đây."
                  : "Chưa có lịch ở đây."}
            </p>
            {(query || course) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setQuery("");
                  setCourse("");
                  setPage(1);
                }}
              >
                Xóa bộ lọc
              </Button>
            )}
          </div>
        )}
      </div>
      <Pagination
        page={current}
        pageSize={pageSize}
        totalCount={results.length}
        onPageChange={setPage}
      />
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!pending) setOpen(value);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{createLabel}</DialogTitle>
            <DialogDescription>
              Mặc định chỉ bạn xem được. Mục chia sẻ cần được quản trị viên duyệt.
            </DialogDescription>
          </DialogHeader>
          <form className="mt-4 space-y-4 text-sm" onSubmit={add}>
            <label className="grid gap-2 font-medium">
              Tiêu đề
              <Input name="title" required minLength={3} maxLength={120} />
            </label>
            {resources ? (
              <label className="grid min-w-0 gap-2 font-medium">
                Học phần
                <NativeSelect name="courseId" required defaultValue={course}>
                  <option value="" disabled>
                    Chọn học phần
                  </option>
                  {courseOptions}
                </NativeSelect>
              </label>
            ) : (
              <label className="grid gap-2 font-medium">
                Ngày diễn ra
                <Input name="date" type="date" min={today} required />
              </label>
            )}
            {!resources && <label className="grid gap-2 font-medium">Địa điểm (tùy chọn)<Input name="venue" maxLength={160}/></label>}
            <label className="grid gap-2 font-medium">
              Liên kết HTTPS
              <Input type="url" name="url" required maxLength={1000} placeholder="https://…" />
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input name="share" type="checkbox" className="size-4 accent-primary" />
              <span>Chia sẻ với cộng đồng <strong>UniMate</strong></span>
            </label>
            {error && (
              <p role="alert" className="text-error">
                {error}
              </p>
            )}
            <Button type="submit" loading={pending} className="w-full">
              Lưu
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
