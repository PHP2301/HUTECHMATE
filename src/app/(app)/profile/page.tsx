import { GraduationCap, LockKeyhole, Shapes } from "lucide-react";
import { PageTransition } from "@/components/motion/page-transition";
import { requireAuthPage } from "@/lib/auth/guards";
import { ProfileForm } from "@/features/profile/components/profile-form";
import { getMyFullProfile, getProfileReferenceData } from "@/features/profile/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Hồ sơ cá nhân — UniMate",
};

const profileSections = [
  { id: "profile-academic", label: "Học tập", icon: GraduationCap },
  { id: "profile-skills", label: "Kỹ năng", icon: Shapes },
  { id: "profile-details", label: "Giới thiệu", icon: LockKeyhole },
];

export default async function ProfilePage() {
  const user = await requireAuthPage("/login");
  const [referenceData, initialProfile] = await Promise.all([
    getProfileReferenceData(),
    getMyFullProfile(user.userId),
  ]);

  const profile = initialProfile.profile;
  const name = profile?.display_name || user.displayName;
  const initials = name.trim().split(/\s+/).slice(-2).map((word) => word.charAt(0)).join("").toLocaleUpperCase("vi");
  const university = referenceData.universities.find((item) => item.id === profile?.university_id);
  const major = referenceData.majors.find((item) => item.id === profile?.major_id);

  return (
    <PageTransition className="mx-auto max-w-4xl space-y-5">
      <header className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 campus-grid px-4 py-4 text-text-primary sm:px-6">
          <h1 className="text-2xl font-bold tracking-tight">Hồ sơ cá nhân</h1>
          <div className="flex min-w-0 items-center gap-2.5">
            <div aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-container text-lg font-bold text-primary-hover">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="wrap-break-word text-sm font-semibold">{name}</p>
              <p className="text-xs leading-relaxed text-campus-muted">
                {major?.name ?? university?.name ?? <>Sinh viên <strong>UniMate</strong></>}
              </p>
            </div>
          </div>
        </div>
        <nav aria-label="Các mục hồ sơ" className="flex flex-wrap gap-1.5 p-2.5">
          {profileSections.map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className="flex min-h-11 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-text-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Icon aria-hidden="true" className="size-4 shrink-0 text-primary-hover" />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </header>
      <ProfileForm
        mode="edit"
        referenceData={referenceData}
        initialProfile={initialProfile}
        fallbackDisplayName={user.displayName}
      />
    </PageTransition>
  );
}
