import { expect, test } from "@playwright/test";

const LIVE_ENABLED = process.env.E2E_SUPABASE_ENABLED === "true";

test.describe("Live Supabase End-to-End Flows", () => {
  test.skip(
    !LIVE_ENABLED,
    "Requires live Supabase environment with seeded test accounts (E2E_SUPABASE_ENABLED=true).",
  );

  test("student login, courses catalog, messages, and notifications", async ({ page }) => {
    const email = process.env.E2E_STUDENT_A_EMAIL ?? process.env.E2E_STUDENT_EMAIL;
    const password = process.env.E2E_STUDENT_A_PASSWORD ?? process.env.E2E_STUDENT_PASSWORD;
    test.skip(!email || !password, "E2E_STUDENT_A_EMAIL / E2E_STUDENT_A_PASSWORD not provided.");

    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(email!);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(password!);
    await page.getByRole("button", { name: /Đăng nhập/i }).click();

    await expect(page).toHaveURL(/\/(dashboard|onboarding)/);

    await page.goto("/courses");
    await expect(
      page.getByRole("heading", { level: 1, name: /Học phần & Nhóm học vượt/i }),
    ).toBeVisible();

    await page.goto("/messages");
    await expect(
      page.getByRole("heading", { level: 1, name: /Tin nhắn & Kết nối/i }),
    ).toBeVisible();
    await expect(page.getByRole("tab", { name: /Hội thoại/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Lời mời/i })).toBeVisible();

    await page.goto("/notifications");
    await expect(page.getByRole("heading", { level: 1, name: /Thông báo/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Tất cả/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Chưa đọc/i })).toBeVisible();
  });

  test("admin login and moderation routes", async ({ page }) => {
    const email = process.env.E2E_ADMIN_EMAIL;
    const password = process.env.E2E_ADMIN_PASSWORD;
    test.skip(!email || !password, "E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD not provided.");

    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(email!);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(password!);
    await page.getByRole("button", { name: /Đăng nhập/i }).click();

    await expect(page).toHaveURL(/\/(dashboard|admin|onboarding)/);

    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1, name: /Tổng quan quản trị/i })).toBeVisible();

    await page.goto("/admin/approvals");
    await expect(page.getByRole("heading", { level: 1, name: /Duyệt nội dung/i })).toBeVisible();

    await page.goto("/admin/courses");
    await expect(
      page.getByRole("heading", { level: 1, name: /Danh mục học phần/i }),
    ).toBeVisible();
    await expect(
      page.getByText(/Import Danh mục Học phần/i),
    ).toBeVisible();

    await page.goto("/admin/users");
    await expect(
      page.getByRole("heading", { level: 1, name: /Quản lý người dùng & Kỹ năng/i }),
    ).toBeVisible();

    await page.goto("/admin/reports");
    await expect(
      page.getByRole("heading", { level: 1, name: /Báo cáo vi phạm/i }),
    ).toBeVisible();
  });
});
