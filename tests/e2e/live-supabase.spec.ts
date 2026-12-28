import { expect, test, type Page } from "@playwright/test";

const LIVE_ENABLED = process.env.E2E_SUPABASE_ENABLED === "true";

function required(key: string) {
  const value = process.env[key];
  if (!value?.trim()) throw new Error(`Missing ${key} for isolated live E2E run.`);
  return value;
}

async function loginAs(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByTestId("auth-email-option").click();
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Đăng nhập/i }).click();
  await expect(page).toHaveURL(/\/(dashboard|onboarding|admin)/);
}

test.describe("Live Supabase End-to-End Flows", () => {
  test.skip(
    !LIVE_ENABLED,
    "Requires live Supabase environment with seeded test accounts (E2E_SUPABASE_ENABLED=true).",
  );

  test("student login, courses catalog, study/project groups, messages, and notifications", async ({
    page,
  }) => {
    await loginAs(page, required("E2E_STUDENT_A_EMAIL"), required("E2E_STUDENT_A_PASSWORD"));

    await page.goto("/courses");
    await expect(page.getByRole("heading", { level: 1, name: /Học phần & Nhóm học vượt/i })).toBeVisible();

    await page.goto("/projects");
    await expect(page.getByRole("heading", { level: 1, name: /Nhóm Đồ án/i })).toBeVisible();

    await page.goto("/my-groups");
    await expect(page).toHaveURL(/\/my-groups/);

    await page.goto("/messages");
    await expect(page.getByRole("heading", { level: 1, name: /Tin nhắn & Kết nối/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Hội thoại/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Lời mời/i })).toBeVisible();

    await page.goto("/notifications");
    await expect(page.getByRole("heading", { level: 1, name: /Thông báo/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Tất cả/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Chưa đọc/i })).toBeVisible();
  });

  test("multi-context chat between Student A and Student B persists across reload without duplicates", async ({
    browser,
  }) => {
    const emailA = required("E2E_STUDENT_A_EMAIL");
    const emailB = required("E2E_STUDENT_B_EMAIL");
    const passwordA = required("E2E_STUDENT_A_PASSWORD");
    const passwordB = required("E2E_STUDENT_B_PASSWORD");
    const id = required("E2E_CONVERSATION_ID");
    expect(emailA.toLowerCase() !== emailB.toLowerCase()).toBe(true);
    expect(id).toMatch(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);

    const contextA = await browser.newContext();
    const contextB = await browser.newContext();

    try {
      const pageA = await contextA.newPage();
      const pageB = await contextB.newPage();

      await Promise.all([loginAs(pageA, emailA, passwordA), loginAs(pageB, emailB, passwordB)]);

      // Always require the same explicitly seeded chat. No invitation is accepted here.
      await Promise.all(
        [pageA, pageB].map(async (page) => {
          await page.goto(`/messages?c=${id}`);
          await expect(page.locator("form[data-conversation-id]")).toHaveAttribute(
            "data-conversation-id",
            id,
          );
          await expect(page.getByLabel("Nội dung tin nhắn")).toBeEnabled();
        }),
      );
      const history = (page: Page) => page.getByRole("log", { name: "Lịch sử tin nhắn" });
      const conversationInputA = pageA.getByLabel("Nội dung tin nhắn");
      const uniqueText = `UniMate E2E ${Date.now()}`;
      await conversationInputA.fill(uniqueText);
      await pageA.getByRole("button", { name: "Gửi tin nhắn" }).click();

      // Appears in Student A without duplicates
      await expect(history(pageA).getByText(uniqueText, { exact: true })).toHaveCount(1);

      // Appears in Student B without reload (subscription or reconnect fallback)
      await expect(history(pageB).getByText(uniqueText, { exact: true })).toHaveCount(1, { timeout: 15_000 });

      // Reload Student B and confirm PostgreSQL persistence + zero duplicate rows
      await pageB.reload();
      await expect(history(pageB).getByText(uniqueText, { exact: true })).toHaveCount(1);
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });

  test("admin login and moderation routes", async ({ page }) => {
    await loginAs(page, required("E2E_ADMIN_EMAIL"), required("E2E_ADMIN_PASSWORD"));

    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1, name: /Tổng quan quản trị/i })).toBeVisible();

    await page.goto("/admin/approvals");
    await expect(page.getByRole("heading", { level: 1, name: /Duyệt nội dung/i })).toBeVisible();

    await page.goto("/admin/courses");
    await expect(page.getByRole("heading", { level: 1, name: /Danh mục học phần/i })).toBeVisible();
    await page.getByRole("tab", { name: "Nhập học phần" }).click();
    await expect(page.getByLabel(/Chọn tệp học phần/)).toBeVisible();

    await page.goto("/admin/users");
    await expect(
      page.getByRole("heading", { level: 1, name: /Quản lý người dùng & Kỹ năng/i }),
    ).toBeVisible();

    await page.goto("/admin/reports");
    await expect(page.getByRole("heading", { level: 1, name: /Báo cáo vi phạm/i })).toBeVisible();
  });
});
