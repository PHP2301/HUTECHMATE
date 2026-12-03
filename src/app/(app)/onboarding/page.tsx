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
    <PageTransition>
      <PageHeader
        title="Hoàn thiện hồ sơ sinh viên"
        description="Cung cấp thông tin ngành học và kỹ năng để hệ thống gợi ý nhóm đồ án phù hợp."
      />
      <ProfileForm
        mode="onboarding"
        referenceData={referenceData}
        initialProfile={initialProfile}
        fallbackDisplayName={user.displayName}
      />
    </PageTransition>
  );
}
