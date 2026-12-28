import Link from "next/link";
import { ChevronRight, FileText, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { requireAuthPage } from "@/lib/auth/guards";
import { getMyFullProfile } from "@/features/profile/queries";
import { AccountDeletionCard } from "@/features/profile/components/account-deletion-card";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Cài đặt tài khoản — UniMate",
};

const settingsLinks = [
  { href: "/reset-password", label: "Đổi mật khẩu", icon: KeyRound },
  { href: "/privacy", label: "Quyền riêng tư", icon: ShieldCheck },
  { href: "/terms", label: "Điều khoản sử dụng", icon: FileText },
];

export default async function SettingsPage() {
  const user = await requireAuthPage("/login");
  const fullProfile = await getMyFullProfile(user.userId);
  const email = fullProfile.privateInfo?.email ?? user.email;

  return (
    <PageTransition className="space-y-5">
      <PageHeader title="Cài đặt tài khoản" />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <section aria-label="Tài khoản" className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-text-primary">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-container text-primary-hover">
            <UserRound className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="wrap-anywhere text-sm font-semibold">{email}</p>
            <p className="text-xs text-text-secondary">{user.role === "admin" ? "Quản trị viên" : "Sinh viên"}</p>
          </div>
        </section>

        <div className="min-w-0 space-y-4">
          <nav aria-label="Bảo mật và quyền riêng tư" className="divide-y divide-border rounded-2xl border border-border bg-surface p-1">
            {settingsLinks.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex min-h-14 items-center gap-3 rounded-lg px-4 text-sm font-semibold text-text-primary hover:bg-surface-subtle"
              >
                <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                {label}
                <ChevronRight className="ml-auto size-4 shrink-0 text-text-secondary" aria-hidden="true" />
              </Link>
            ))}
          </nav>
          <AccountDeletionCard deletionRequestedAt={fullProfile.privateInfo?.deletionRequestedAt ?? null} />
        </div>
      </div>
    </PageTransition>
  );
}
