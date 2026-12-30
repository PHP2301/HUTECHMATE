import { describe, expect, it } from "vitest";
import { parseLocale, parseTheme } from "@/lib/preferences/constants";
import { getMessages } from "@/lib/preferences/dictionary";

describe("Theme & Locale preferences", () => {
  it("parses theme and locale cookies safely with dark/vi defaults", () => {
    expect(parseTheme(undefined)).toBe("dark");
    expect(parseTheme("unknown")).toBe("dark");
    expect(parseTheme("light")).toBe("light");

    expect(parseLocale(undefined)).toBe("vi");
    expect(parseLocale("fr")).toBe("vi");
    expect(parseLocale("en")).toBe("en");
  });

  it("provides matching VI and EN dictionaries for auth, landing, dashboard, and settings", () => {
    const vi = getMessages("vi");
    const en = getMessages("en");

    expect(vi.auth.googleRegisterBtn).toBe("Tiếp tục với tư cách Sinh viên");
    expect(en.auth.googleRegisterBtn).toBe("Continue as Student");
    expect(vi.dashboard.greeting("Phạm Phước")).toBe("Xin chào, Phạm Phước!");
    expect(en.dashboard.greeting("Phạm Phước")).toBe("Welcome, Phạm Phước!");
    expect(Object.keys(vi.status).sort()).toEqual(Object.keys(en.status).sort());
    expect(Object.keys(vi.nav).sort()).toEqual(Object.keys(en.nav).sort());
    expect(Object.keys(vi.market).sort()).toEqual(Object.keys(en.market).sort());
    expect(vi.market.tabs.length).toEqual(en.market.tabs.length);
  });
});
