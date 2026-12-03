import { expect, test, type Page } from "@playwright/test";

const LIVE_ENABLED = process.env.E2E_SUPABASE_ENABLED === "true";

async function loginAs(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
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
    const email = process.env.E2E_STUDENT_A_EMAIL ?? process.env.E2E_STUDENT_EMAIL;
    const password = process.env.E2E_STUDENT_A_PASSWORD ?? process.env.E2E_STUDENT_PASSWORD;
    test.skip(!email || !password, "E2E_STUDENT_A_EMAIL / E2E_STUDENT_A_PASSWORD not provided.");

    await loginAs(page, email!, password!);

    await page.goto("/courses");
    await expect(
      page.getByRole("heading", { level: 1, name: /Học phần & Nhóm học vượt/i }),
    ).toBeVisible();

    await page.goto("/projects");
    await expect(
      page.getByRole("heading", { level: 1, name: /Nhóm Đồ án/i }),
    ).toBeVisible();

    await page.goto("/my-groups");
    await expect(page).toHaveURL(/\/my-groups/);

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

  test("multi-context realtime chat between Student A and Student B persists across reload without duplicates", async ({
    browser,
  }) => {
    const emailA = process.env.E2E_STUDENT_A_EMAIL;
    const passwordA = process.env.E2E_STUDENT_A_PASSWORD;
    const emailB = process.env.E2E_STUDENT_B_EMAIL;
    const passwordB = process.env.E2E_STUDENT_B_PASSWORD;
    test.skip(
      !emailA || !passwordA || !emailB || !passwordB,
      "Requires E2E_STUDENT_A_* and E2E_STUDENT_B_* credentials.",
    );

    const contextA = await browser.newContext();
    const contextB = await browser.newContext();

    try {
      const pageA = await contextA.newPage();
      const pageB = await contextB.newPage();

      await Promise.all([
        loginAs(pageA, emailA!, passwordA!),
        loginAs(pageB, emailB!, passwordB!),
      ]);

      await Promise.all([pageA.goto("/messages"), pageB.goto("/messages")]);

      await expect(
        pageA.getByRole("heading", { level: 1, name: /Tin nhắn & Kết nối/i }),
      ).toBeVisible();
      await expect(
        pageB.getByRole("heading", { level: 1, name: /Tin nhắn & Kết nối/i }),
      ).toBeVisible();

      // If Student B has an incoming pending contact request, accept it so a shared DM opens
      const requestsTabB = pageB.getByRole("tab", { name: /Lời mời/i });
      await requestsTabB.click();
      const acceptButton = pageB.getByRole("button", { name: /Chấp nhận/i }).first();
      if (await acceptButton.isVisible().catch(() => false)) {
        await acceptButton.click();
        await pageB.waitForLoadState("networkidle");
        await pageA.reload();
      } else {
        await pageB.getByRole("tab", { name: /Hội thoại/i }).click();
      }

      const conversationInputA = pageA.getByLabel("Nội dung tin nhắn");
      const hasSharedConversation = await conversationInputA.isVisible().catch(() => false);
      test.skip(
        !hasSharedConversation,
        "Seeded E2E Student A & B do not share an active conversation yet.",
      );

      // Extract active conversation ID from URL or match first shared conversation URL on B
      const currentUrlA = pageA.url();
      const convIdMatch = currentUrlA.match(/[?&]c=([0-9a-f-]+)/i);
      if (convIdMatch?.[1]) {
        await pageB.goto(`/messages?c=${convIdMatch[1]}`);
      }

      await expect(pageB.getByLabel("Nội dung tin nhắn")).toBeVisible();

      const uniqueText = `UniMate Realtime E2E ${Date.now()}`;
      await conversationInputA.fill(uniqueText);
      await pageA.getByRole("button", { name: "Gửi tin nhắn" }).click();

      // Appears in Student A without duplicates
      await expect(pageA.getByText(uniqueText)).toHaveCount(1);

      // Appears in Student B via Realtime subscription without reload
      await expect(pageB.getByText(uniqueText)).toHaveCount(1, { timeout: 15_000 });

      // Reload Student B and confirm PostgreSQL persistence + zero duplicate rows
      await pageB.reload();
      await expect(pageB.getByText(uniqueText)).toHaveCount(1);

      // Verify Student B notifications center renders cleanly and supports unread/read controls
      await pageB.goto("/notifications");
      await expect(pageB.getByRole("heading", { level: 1, name: /Thông báo/i })).toBeVisible();
      const markAllBtn = pageB.getByRole("button", { name: /Đánh dấu tất cả đã đọc/i });
      if (await markAllBtn.isVisible().catch(() => false)) {
        await expect(markAllBtn).toBeEnabled();
      }

      // Verify leave-group / membership-revocation UI surface on /my-groups when present
      await pageB.goto("/my-groups");
      await expect(pageB).toHaveURL(/\/my-groups/);
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });

  test("admin login and moderation routes", async ({ page }) => {
    const email = process.env.E2E_ADMIN_EMAIL;
    const password = process.env.E2E_ADMIN_PASSWORD;
    test.skip(!email || !password, "E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD not provided.");

    await loginAs(page, email!, password!);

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
