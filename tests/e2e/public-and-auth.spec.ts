import { expect, test } from "@playwright/test";

const PROTECTED_ROUTES = [
  "/dashboard",
  "/messages",
  "/notifications",
  "/profile",
  "/settings",
  "/onboarding",
  "/study-groups/new",
  "/admin",
  "/admin/approvals",
  "/admin/courses",
  "/admin/users",
  "/admin/reports",
];

test.describe("Public Pages & Auth Guards", () => {
  test("landing page renders UniMate copy, legal disclaimer, and no AI labels", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");

    await expect(
      page.getByRole("heading", { level: 1, name: /Tìm đúng nhóm\. Học đúng kế hoạch\./ }),
    ).toBeVisible();

    await expect(
      page.getByText(/Nền tảng độc lập — không phải hệ thống chính thức của HUTECH/).first(),
    ).toBeVisible();

    await expect(page.getByRole("link", { name: /Tìm nhóm đồ án/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Tìm lớp học vượt/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Chính sách bảo mật/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Điều khoản sử dụng/i })).toBeVisible();

    await expect(page.getByText("AI Recommendation", { exact: false })).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("privacy, terms, and courses pages load without console errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/privacy");
    await expect(
      page.getByRole("heading", { level: 1, name: /Chính sách quyền riêng tư/i }),
    ).toBeVisible();

    await page.goto("/terms");
    await expect(
      page.getByRole("heading", { level: 1, name: /Điều khoản sử dụng/i }),
    ).toBeVisible();

    await page.goto("/courses");
    await expect(
      page.getByRole("heading", { level: 1, name: /Học phần & Nhóm học vượt/i }),
    ).toBeVisible();
    await expect(page.getByRole("tab", { name: /Môn học/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Nhóm đang mở/i })).toBeVisible();

    await page.goto("/projects");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.goto("/recruitment");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test("auth pages render and handle unconfigured submit safely", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/login");
    await expect(page.getByTestId("auth-google-button")).toBeVisible();
    await page.getByTestId("auth-email-option").click();
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();

    await page.locator("#email").fill("student@example.edu.vn");
    await page.locator("#password").fill("Password123!");
    await page.getByRole("button", { name: /Đăng nhập/i }).click();

    await expect(page.getByRole("alert").first()).toBeVisible();

    await page.goto("/register");
    await expect(page.getByTestId("auth-google-button")).toBeVisible();
    await page.getByTestId("auth-email-option").click();
    await expect(page.locator("#displayName")).toBeVisible();
    await expect(page.locator("#email")).toBeVisible();

    await page.goto("/forgot-password");
    await expect(page.locator("#email")).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test("protected student and admin routes redirect unauthenticated users to /login", async ({
    page,
  }) => {
    for (const route of PROTECTED_ROUTES) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/);
    }
  });
});
