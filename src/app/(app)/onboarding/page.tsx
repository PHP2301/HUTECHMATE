import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { requireAuthPage } from "@/lib/auth/guards";
import { ProfileForm } from "@/features/profile/components/profile-form";
import { getMyFullProfile, getProfileReferenceData } from "@/features/profile/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Hoàn thiện hồ sơ — UniMate",
};

export default async function OnboardingPage() {
  const user = await requireAuthPage("/login");
  const [referenceData, initialProfile] = await Promise.all([
    getProfileReferenceData(),
    getMyFullProfile(user.userId),
  ]);

  return (
    <PageTransition className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="Hoàn thiện hồ sơ sinh viên" />
      <ProfileForm
        mode="onboarding"
        referenceData={referenceData}
        initialProfile={initialProfile}
        fallbackDisplayName={user.displayName}
      />
    </PageTransition>
  );
}
