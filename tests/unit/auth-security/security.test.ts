import { describe, expect, it } from "vitest";
import { isAllowedStudentEmail } from "@/features/auth/schemas";
import {
  checkMemoryRateLimit,
} from "@/lib/security/rate-limit";
import {
  escapeHtml,
  sanitizeHttpUrl,
  sanitizePlainText,
  sanitizeRedirectPath,
} from "@/lib/security/sanitize";
import { matchesVietnameseQuery, normalizeVietnameseText } from "@/lib/security/vietnamese";

describe("Security & Sanitization", () => {
  it("neutralizes dangerous HTML / XSS characters via escapeHtml and strips control chars", () => {
    const payload = '<script>alert("xss")</script>\u0000Hello';
    const plain = sanitizePlainText(payload);
    expect(plain).not.toContain("\u0000");
    expect(escapeHtml(plain)).toBe("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;Hello");
  });

  it("blocks open-redirect URLs in sanitizeRedirectPath", () => {
    expect(sanitizeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/courses?q=lap-trinh")).toBe("/courses?q=lap-trinh");
    expect(sanitizeRedirectPath("https://evil.example.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("//evil.example.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil")).toBe("/dashboard");
  });

  it("validates http/https URLs only in sanitizeHttpUrl", () => {
    expect(sanitizeHttpUrl("https://github.com/unimate")).toBe("https://github.com/unimate");
    expect(sanitizeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeHttpUrl("data:text/html,xss")).toBeNull();
  });

  it("enforces email domain allowlist only when configured", () => {
    expect(isAllowedStudentEmail("sv@gmail.com", "")).toBe(true);
    expect(isAllowedStudentEmail("sv@hutech.edu.vn", "hutech.edu.vn")).toBe(true);
    expect(isAllowedStudentEmail("sv@gmail.com", "hutech.edu.vn")).toBe(false);
  });

  it("enforces server memory rate limits", () => {
    const key = `test-rate-${Date.now()}`;
    expect(checkMemoryRateLimit(key, 60_000, 2)).toBe(true);
    expect(checkMemoryRateLimit(key, 60_000, 2)).toBe(true);
    expect(checkMemoryRateLimit(key, 60_000, 2)).toBe(false);
  });
});

describe("Vietnamese Search Normalization", () => {
  it("normalizes Vietnamese diacritics and đ/Đ identically", () => {
    expect(normalizeVietnameseText("Đồ án Chuyên Ngành Công Nghệ Phần Mềm")).toBe(
      "do an chuyen nganh cong nghe phan mem",
    );
    expect(matchesVietnameseQuery("Lập trình hướng đối tượng", "lap trinh huong doi tuong")).toBe(true);
    expect(matchesVietnameseQuery("Giáo dục quốc phòng và an ninh", "quoc phong")).toBe(true);
    expect(matchesVietnameseQuery("CMP436 Đồ án chuyên ngành", "cmp436")).toBe(true);
  });
});
