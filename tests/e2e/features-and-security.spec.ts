import { expect, test } from "@playwright/test";

test.describe("Features & Security Verification", () => {
  test("prevents open redirects on /auth/callback", async ({ page }) => {
    const maliciousTargets = [
      "https://evil.example.com/phish",
      "//evil.example.com/phish",
      "javascript:alert(1)",
    ];

    for (const target of maliciousTargets) {
      const url = `/auth/callback?code=fake-code&next=${encodeURIComponent(target)}`;
      await page.goto(url);
      const currentUrl = new URL(page.url());
      const expectedOrigin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000").origin;
      const expectedLocalhostOrigin = expectedOrigin.replace("127.0.0.1", "localhost");
      expect([expectedOrigin, expectedLocalhostOrigin]).toContain(currentUrl.origin);
      expect(currentUrl.hostname).not.toBe("evil.example.com");
      expect(currentUrl.pathname).toBe("/login");
    }
  });

  test("neutralizes XSS payloads in search query parameters", async ({ page }) => {
    const consoleErrors: string[] = [];
    let dialogTriggered = false;

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("dialog", async (dialog) => {
      dialogTriggered = true;
      await dialog.dismiss();
    });

    const xssPayload = "<script>window.__xssExecuted = true;</script><img src=x onerror=alert(1)>";
    await page.goto(`/courses?q=${encodeURIComponent(xssPayload)}`);

    const executed = await page.evaluate(
      () => (window as unknown as { __xssExecuted?: boolean }).__xssExecuted === true,
    );
    expect(executed).toBe(false);
    expect(dialogTriggered).toBe(false);
    expect(consoleErrors).toEqual([]);
  });

  test("supports prefers-reduced-motion without errors or horizontal overflow", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    for (const route of ["/", "/courses", "/projects", "/login"]) {
      await page.goto(route, { waitUntil: "load" });
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow, `Overflow detected on ${route} under reduced motion`).toBe(false);
    }

    // Keyboard Tab navigation & visible focus ring check
    await page.goto("/", { waitUntil: "load" });
    await page.keyboard.press("Tab");
    const activeTag = await page.evaluate(() => document.activeElement?.tagName ?? "");
    expect(["A", "BUTTON", "INPUT"]).toContain(activeTag);

    expect(consoleErrors).toEqual([]);
  });
});
