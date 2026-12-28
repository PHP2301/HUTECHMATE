import { describe, expect, it } from "vitest";
import { calendarFile, isCampusLink, submission, type CampusItem } from "@/features/campus/model";

describe("UniMate campus", () => {
  it("requires a valid date or course, depending on the submission", () => {
    const base = { title: "Học SQL", share: false, url: "https://example.test/" };
    expect(submission.safeParse({ ...base, kind: "resources", date: "2027-01-01" }).success).toBe(false);
    expect(submission.safeParse({ ...base, kind: "events", date: "2027-02-29" }).success).toBe(false);
    expect(submission.safeParse({ ...base, kind: "events", date: "2028-02-29" }).success).toBe(true);
  });

  it("only accepts absolute HTTPS links without embedded credentials", () => {
    for (const url of [
      "javascript:alert(1)",
      "//example.test",
      "http://example.test",
      "https://a@b.test",
      "https://a.test/\n",
    ]) {
      expect(isCampusLink(url)).toBe(false);
    }
    expect(isCampusLink("https://example.test/doc?q=%20#intro")).toBe(true);
  });

  it("exports a folded all-day event without extra lines from user text", () => {
    const item: CampusItem = {
      id: "abc",
      mine: false,
      visibility: "deadline",
      date: "2026-12-31",
      course: null,
      url: "/projects/abc",
      title: "Lập trình; Java, C\r\nEND:VEVENT " + "đồ án ".repeat(20),
    };
    const output = calendarFile(item, "https://example.test");
    for (const line of output.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(output).toContain("DTEND;VALUE=DATE:20270101");
    expect(output).toContain("URL:https://example.test/projects/abc");
    expect(output).toContain("SUMMARY:Lập trình\\; Java\\, C END:VEVENT");
    expect(output.match(/\r\nEND:VEVENT/g)).toHaveLength(1);
  });
});
