import { z } from "zod";

export type CampusKind = "resources" | "events";
export type CourseOption = { id: string; code: string; name: string };
export type CampusItem = {
  id: string;
  title: string;
  url: string;
  course: CourseOption | null;
  date: string | null;
  venue?: string | null;
  mine: boolean;
  visibility: "private" | "pending" | "published" | "rejected" | "reference" | "deadline";
};

export function isCampusLink(value: string) {
  if (!/^https:\/\/[^\s/@\\]+([/?#][^\s\\]*)?$/.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

const fields = z.object({
  title: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(/^[^\r\n\t]+$/),
  url: z.string().trim().max(1000).refine(isCampusLink),
  share: z.boolean(),
});

export const submission = z.discriminatedUnion("kind", [
  fields.extend({ kind: z.literal("resources"), courseId: z.uuid() }),
  fields.extend({ kind: z.literal("events"), date: z.iso.date(), venue: z.string().trim().max(160).optional() }),
]);

// Fold calendar lines by UTF-8 bytes, including the leading space on continuations.
function fold(line: string) {
  let size = 0;
  let result = "";
  const encoder = new TextEncoder();
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    if (size + bytes > 75) {
      result += "\r\n ";
      size = 1;
    }
    result += ch;
    size += bytes;
  }
  return result;
}

export function calendarFile(item: CampusItem, origin: string) {
  if (!item.date) throw new Error("Thiếu ngày sự kiện");
  const next = new Date(item.date + "T00:00:00Z");
  next.setUTCDate(next.getUTCDate() + 1);
  const summary = item.title.replace(/[\r\n]+/g, " ").replace(/[\\;,]/g, "\\$&");
  const url = new URL(item.url, origin).href;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UniMate//Campus//VI",
    "BEGIN:VEVENT",
    "UID:" + item.id + "@unimate",
    "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z",
    "DTSTART;VALUE=DATE:" + item.date.replaceAll("-", ""),
    "DTEND;VALUE=DATE:" + next.toISOString().slice(0, 10).replaceAll("-", ""),
    "SUMMARY:" + summary,
    ...(item.venue ? ["LOCATION:" + item.venue.replace(/[\r\n]+/g, " ").replace(/[\\;,]/g, "\\$&")] : []),
    "URL:" + url,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
