import { redirect } from "next/navigation";

export default function StudyGroupsIndexPage() {
  redirect("/courses?tab=groups");
}
