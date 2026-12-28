import { PageTransition } from "@/components/motion/page-transition";
import { getVerifiedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { vietnamDate } from "@/features/project-groups/schemas";
import { CampusBoard } from "./campus-board";
import { isCampusLink, type CampusItem, type CampusKind, type CourseOption } from "./model";

const references = [
  [
    "CMP175",
    "Nền tảng phát triển web",
    "https://developer.mozilla.org/en-US/docs/Learn_web_development",
  ],
  ["CMP101", "Quản lý mã nguồn với GitHub", "https://docs.github.com/en/get-started"],
  ["COS122", "Thực hành SQL với PostgreSQL", "https://www.postgresql.org/docs/current/tutorial.html"],
  ["CMP1024", "Lập trình Java từ cơ bản", "https://dev.java/learn/"],
  ["CMP175", "Xây dựng giao diện với React", "https://react.dev/learn"],
] as const;

export async function CampusCatalog({
  kind,
  courseCode,
  review,
}: {
  kind: CampusKind;
  courseCode?: string;
  review?: boolean;
}) {
  const [client, user] = await Promise.all([createSupabaseServerClient(), getVerifiedUser()]);
  const today = vietnamDate();
  const resources = kind === "resources";
  const [catalog, projects, entries] = await Promise.all([
    resources && client
      ? client.from("courses").select("id, code, name").eq("is_active", true).order("code")
      : null,
    !resources && client
      ? client
          .from("project_groups")
          .select("id, title, recruitment_deadline")
          .eq("moderation_status", "approved")
          .eq("operational_status", "recruiting")
          .gte("recruitment_deadline", today)
          .order("recruitment_deadline")
      : null,
    client && user
      ? client
          .from("campus_items")
          .select("id, title, url, course_id, event_date, venue, owner_id, visibility")
          .not(resources ? "course_id" : "event_date", "is", null)
          .order("created_at", { ascending: false })
      : null,
  ]);
  const courses: CourseOption[] = catalog?.data ?? [];
  const items: CampusItem[] = [];
  for (const row of entries?.data ?? []) {
    if (!isCampusLink(row.url) || (row.visibility === "rejected" && row.owner_id !== user?.userId))
      continue;
    items.push({
      id: row.id,
      title: row.title,
      url: row.url,
      date: row.event_date,
      venue: row.venue,
      course: courses.find((c) => c.id === row.course_id) ?? null,
      mine: user?.userId === row.owner_id,
      visibility: row.visibility,
    });
  }
  if (resources) {
    for (const [code, title, url] of references) {
      const course = courses.find((c) => c.code === code);
      if (course)
        items.push({ id: url, title, url, course, date: null, mine: false, visibility: "reference" });
    }
  } else {
    for (const project of projects?.data ?? []) {
      items.push({
        id: project.id,
        title: project.title,
        url: "/projects/" + project.id,
        date: project.recruitment_deadline,
        course: null,
        mine: false,
        visibility: "deadline",
      });
    }
    items.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  }
  return (
    <PageTransition>
      <CampusBoard
        key={kind + (courseCode ?? "") + Boolean(review)}
        review={Boolean(review && user?.role === "admin")}
        items={items}
        courses={courses}
        kind={kind}
        role={user?.role}
        today={today}
        ready={Boolean(client) && !entries?.error && !catalog?.error && !projects?.error}
        initialCourse={courses.find((c) => c.code === courseCode)?.id ?? ""}
      />
    </PageTransition>
  );
}
