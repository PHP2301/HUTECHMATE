import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { requireAuthPage } from "@/lib/auth/guards";
import { ProfileForm } from "@/features/profile/components/profile-form";
import { getMyFullProfile, getProfileReferenceData } from "@/features/profile/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Hồ sơ cá nhân — UniMate",
};

export default async function ProfilePage() {
  const user = await requireAuthPage("/login");
  const [referenceData, initialProfile] = await Promise.all([
    getProfileReferenceData(),
    getMyFullProfile(user.userId),
  ]);

  return (
    <PageTransition>
      <PageHeader
        title="Hồ sơ kỹ năng & học tập"
        description="Cập nhật chuyên ngành, vị trí mong muốn và kỹ năng của bạn."
      />
      <ProfileForm
        mode="edit"
        referenceData={referenceData}
        initialProfile={initialProfile}
        fallbackDisplayName={user.displayName}
      />
    </PageTransition>
  );
}
