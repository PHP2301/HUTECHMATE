import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1280x800", width: 1280, height: 800 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
  { name: "360x800", width: 360, height: 800 },
] as const;

const SCREENSHOT_DIR = path.resolve(process.cwd(), "outputs/unimate-qa/public");

test.describe("Responsive Layout & Visual Screenshots (6 Viewports)", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  for (const vp of VIEWPORTS) {
    test(`home, courses, and login have zero overflow and console errors at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => pageErrors.push(err.message));

      const routes = [
        { slug: "home", path: "/" },
        { slug: "courses", path: "/courses" },
        { slug: "projects", path: "/projects" },
        { slug: "recruitment", path: "/recruitment" },
        { slug: "login", path: "/login" },
        { slug: "register", path: "/register" },
      ];

      const timings = [];
      for (const route of routes) {
        await page.goto(route.path);
        await page.waitForLoadState("networkidle");

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          loadMs: Math.round(
            (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).loadEventEnd,
          ),
          paintMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
        }));

        timings.push({ page: route.slug, ...metrics });
        expect(
          metrics.scrollWidth,
          `Horizontal overflow on ${route.path} at ${vp.name}: scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth}`,
        ).toBeLessThanOrEqual(metrics.innerWidth);

        if (route.slug === "home" || vp.name === "1440x900" || vp.name === "360x800") {
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `${route.slug}-${vp.name}.png`),
            fullPage: true,
          });
        }
      }

      fs.writeFileSync(
        path.join(SCREENSHOT_DIR, `timings-${vp.name}.json`),
        JSON.stringify(timings, null, 2),
      );
      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
    });
  }
});
