import Link from "next/link";
import { ArrowRight, BookOpen, FolderKanban, Users } from "lucide-react";
import { getVerifiedUser } from "@/lib/auth/session";
import { PublicHeader } from "@/components/layout/public-header";

const destinations = [
  { href: "/projects", label: "Tìm nhóm đồ án", icon: FolderKanban },
  { href: "/courses", label: "Tìm lớp học vượt", icon: BookOpen },
  { href: "/recruitment", label: "Tuyển thành viên", icon: Users },
];

export default async function HomePage() {
  const user = await getVerifiedUser();

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <PublicHeader isAuthenticated={Boolean(user)} />
      <main className="flex-1">
        <section className="bg-campus px-4 pt-12 pb-20 text-center text-white sm:px-6 sm:pt-20 sm:pb-28">
          <h1 className="mx-auto max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            Tìm đúng nhóm. Học đúng kế hoạch.
          </h1>
        </section>

        <nav aria-label="Khám phá UniMate" className="relative mx-auto -mt-9 grid max-w-5xl gap-3 px-4 pb-12 sm:grid-cols-3 sm:px-6">
          {destinations.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-20 items-center gap-3 rounded-2xl border border-border bg-surface p-4 font-semibold text-text-primary shadow-sm hover:border-primary hover:bg-surface-subtle"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-container text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span>{label}</span>
              <ArrowRight className="ml-auto size-4 shrink-0 text-primary" aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-5 text-xs text-text-secondary sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Nền tảng độc lập — không phải hệ thống chính thức của HUTECH</p>
          <nav aria-label="Liên kết pháp lý" className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="inline-flex min-h-11 items-center rounded hover:text-primary">Chính sách bảo mật</Link>
            <Link href="/terms" className="inline-flex min-h-11 items-center rounded hover:text-primary">Điều khoản sử dụng</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
