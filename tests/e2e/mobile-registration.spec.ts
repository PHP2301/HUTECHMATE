import { expect, test } from "@playwright/test";

test("mobile registration stacks four fields and validates agreement and confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/register");
  await expect(page.getByTestId("auth-google-button")).toBeVisible();
  await page.getByTestId("auth-email-option").click();
  const fields = ["displayName", "email", "password", "confirmPassword"].map((id) => page.locator("#" + id));
  const values = ["Sinh viên thử", "signup@example.test", "Demo-Password-1024", "Wrong-Password-1024"];
  let bottom = 0;
  let start = 0;
  for (const [index, field] of fields.entries()) {
    await expect(field).toBeVisible();
    const bounds = await field.boundingBox();
    if (!bounds) throw new Error("Missing registration field");
    if (index === 0) start = bounds.x;
    expect(bounds.x).toBe(start);
    expect(bounds.y).toBeGreaterThan(bottom);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(360);
    bottom = bounds.y + bounds.height;
    await field.fill(values[index]!);
  }
  await page.getByRole("button", { name: "Hiện mật khẩu", exact: true }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await expect(page.locator("#confirmPassword")).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Ẩn mật khẩu", exact: true }).click();
  const submit = page.locator("form button[type=submit]");
  await submit.click();
  await expect(page.getByText(/Bạn cần đồng ý/).first()).toBeVisible();
  await page.locator("#acceptTerms").click();
  await submit.click();
  await expect(page.getByText(/Mật khẩu xác nhận không khớp/).first()).toBeVisible();
});
