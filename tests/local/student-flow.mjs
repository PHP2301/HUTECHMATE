// Local integration tests. Only the private, disposable fixture supplies identities and an inbox.
import { chromium, expect } from "@playwright/test";
import path from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
const baseURL = "http://127.0.0.1:3037";
const output = path.resolve("outputs/unimate-qa/screens");
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const pagePicker = (p) => p.getByRole("combobox", { name: "Chọn trang" });
const courseRows = (p) => p.getByRole("link", { name: "Xem nhóm", exact: true });
const catalogSwitches = (p) => p.getByRole("switch", { name: /^Cho phép mở nhóm học vượt cho / });
const notices = (p) => p.getByRole("tabpanel").getByRole("listitem");
const loginNotice = (p) => p.getByRole("status").filter({ hasText: "Đăng nhập thành công" });
const txt = (p, name) => p.getByText(name, { exact: false });
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(270);
  await p.screenshot({ path: path.join(output, name + ".png"), fullPage: true, animations: "disabled" });
};
const go = async (p, url) => {
  await p.goto(url, { waitUntil: "domcontentloaded" });
  await p.locator("h1").first().waitFor();
  await p.waitForTimeout(260);
};
const inp = (p, id) => p.locator("#" + id);
const submit = (p) => p.locator("form button[type=submit]").last().click();
export async function exercise(local, getMail, sql) {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    headless: true,
  });
  mkdirSync(output, { recursive: true });
  const pages = [];
  let applicant;
  const failures = [];
  async function login(p, email, pwd = local.password) {
    await go(p, "/login");
    await p.getByTestId("auth-email-option").click();
    await inp(p, "email").fill(email);
    await inp(p, "password").fill(pwd);
    await submit(p);
    await p.waitForURL(/\/(dashboard|onboarding|admin)/);
    await p.locator("h1").first().waitFor();
  }

  async function checkLoginNotice(p) {
    const notice = loginNotice(p);
    await expect(notice).toHaveCount(1);
    await expect(notice).toBeInViewport();
    const width = p.viewportSize().width;
    await p.screenshot({
      path: path.join(output, "..", "login-success-" + width + ".png"),
      animations: "disabled",
    });
    if (width < 600) await notice.getByRole("button", { name: "Đóng thông báo" }).click();
    await expect(notice).toHaveCount(0, { timeout: width < 600 ? 1500 : 6000 });
    await p.reload();
    await p.locator("h1").first().waitFor();
    await expect(notice).toHaveCount(0);
    console.log("Login notice PASS", width);
  }

  async function page(width = 390, height = 844) {
    const p = await browser.newPage({
      baseURL,
      viewport: { width, height },
      isMobile: width < 600,
      hasTouch: width < 600,
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => {
      const route = new URL(p.url()).pathname;
      const code = e.message.match(/Minified React error #\d+/)?.[0] ?? e.name;
      const frame = e.stack?.match(/\/_next\/static\/[^\s?)]+/)?.[0];
      console.log("Browser error", route, code, frame);
      failures.push({ route, code, frame });
    });
    p.on("response", (r) => {
      if (r.status() >= 400 && !r.url().includes("favicon"))
        console.log("HTTP", r.status(), new URL(r.url()).pathname);
    });
    pages.push(p);
    return p;
  }

  try {
    for (const run of process.env.UNIMATE_MARKET_ONLY === "1" ? [exchange] : [mobile, notificationsAndRecovery, offline, lifecycle, catalog, guest, campus, exchange, review]) {
      console.log("Local browser suite", run.name);
      await run();
      await Promise.all(pages.splice(0).map((p) => p.context().close()));
    }
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
  }

  async function mobile() {
    const leader = await page(360, 800),
      p = await page();
    const group = "/projects/" + local.project;
    const student = "mobile" + Date.now() + "@example.test",
      name = "Linh Nguyễn";
    applicant = { student, name };
    await go(leader, "/login");
    await leader.getByTestId("auth-email-option").click();
    await inp(leader, "email").fill(local.leader);
    await inp(leader, "password").fill(local.password + "invalid");
    await submit(leader);
    await expect(txt(leader, "Email hoặc mật khẩu không chính xác.")).toBeVisible();
    await expect(loginNotice(leader)).toHaveCount(0);
    await login(leader, local.leader);
    await checkLoginNotice(leader);
    await go(leader, group);
    console.log("B", await leader.locator("h1").first().textContent());
    await expect(txt(leader, "Thành viên (1)").first()).toBeVisible();
    console.log("M01 PASS");
    await go(leader, "/notifications");
    await expect(leader.getByRole("tab", { name: "Chưa đọc (0)" })).toBeVisible();
    await go(p, "/register");
    await p.getByTestId("auth-email-option").click();
    await shot(p, "01-dang-ky");
    await inp(p, "displayName").focus();
    await p.keyboard.press("Tab");
    await expect(inp(p, "email")).toBeFocused();
    const bounds = await Promise.all(
      ["displayName", "email", "password", "confirmPassword"].map((id) => inp(p, id).boundingBox()),
    );
    assert(
      bounds.every(
        (r, i) => r && r.x === bounds[0].x && (!i || r.y > bounds[i - 1].y + bounds[i - 1].height),
      ),
    );
    await inp(p, "displayName").fill(name);
    await inp(p, "email").fill(student);
    await inp(p, "password").fill(local.password);
    await inp(p, "confirmPassword").fill("WrongMatch123");
    await submit(p);
    await txt(p, "Bạn cần đồng ý").first().waitFor();
    await inp(p, "acceptTerms").tap();
    await submit(p);
    await txt(p, "Mật khẩu xác nhận không khớp").first().waitFor();
    console.log("M02 PASS");
    await inp(p, "confirmPassword").fill(local.password);
    await submit(p);
    await txt(p, "kiểm tra hộp thư").first().waitFor();
    const outbox = getMail();
    assert.equal(outbox.email, student);
    assert.equal(new URL(outbox.link).origin, baseURL);
    await p.goto(outbox.link);
    await p.waitForURL(/\/onboarding/);
    console.log("M03 PASS simulated mail");
    await p.context().clearCookies();
    await login(p, student);
    await p.waitForURL(/\/onboarding/);
    await expect(loginNotice(p)).toBeVisible();
    await loginNotice(p).getByRole("button", { name: "Đóng thông báo" }).click();
    await expect(loginNotice(p)).toHaveCount(0);
    await shot(p, "02-hoan-thien");
    await btn(p, "Frontend").first().click();
    await btn(p, "React").first().click();
    await inp(p, "bio").fill("Thử hồ sơ ban đầu");
    local.legacyProfile = true;
    await btn(p, "Hoàn tất hồ sơ").click();
    await p.waitForURL(/\/dashboard/);
    await p.reload();
    console.log("M04 PASS");
    await go(p, "/profile");
    await expect(inp(p, "bio")).toHaveValue("Thử hồ sơ ban đầu");
    await inp(p, "bio").fill("Phát triển giao diện cho sinh viên");
    await btn(p, "TypeScript").first().click();
    await btn(p, "Lưu thay đổi").click();
    await txt(p, "Đã cập nhật hồ sơ").first().waitFor();
    await p.reload();
    await expect(inp(p, "bio")).toHaveValue("Phát triển giao diện cho sinh viên");
    await p.context().clearCookies();
    await login(p, student);
    await go(p, "/profile");
    await expect(inp(p, "bio")).toHaveValue("Phát triển giao diện cho sinh viên");
    await expect(btn(p, "TypeScript").first()).toHaveAttribute("aria-pressed", "true");
    console.log("M05 PASS");
    await go(p, group);
    await inp(p, "joinMessage").fill("x");
    await btn(p, "Gửi yêu cầu tham gia").click();
    await p.waitForTimeout(800);
    await expect(inp(p, "joinMessage")).toBeVisible();
    await inp(p, "joinMessage").fill("Mình phụ trách React và kiểm thử giao diện di động.");
    await btn(p, "Gửi yêu cầu tham gia").click();
    await txt(p, "Yêu cầu tham gia đang chờ duyệt").first().waitFor();
    await p.reload();
    await expect(txt(p, "Yêu cầu tham gia đang chờ duyệt").first()).toBeVisible();
    await shot(p, "03-cho-duyet");
    console.log("M06 PASS");
    await go(p, "/my-groups");
    await p.getByRole("tab", { name: /Yêu cầu/ }).click();
    await expect(txt(p, "UniMate Mobile QA").first()).toBeVisible();
    await go(p, "/dashboard");
    await expect(txt(p, "Đã gửi đơn vào UniMate Mobile QA")).toBeVisible();
    await shot(p, "04-tong-quan");
    console.log("M07 PASS");
    const alert = leader.locator("li").filter({ hasText: name }).filter({ hasText: "UniMate Mobile QA" });
    await expect(alert).toHaveCount(1, { timeout: 16000 });
    await leader.reload();
    await expect(alert).toHaveCount(1);
    await expect(alert.locator("a")).toHaveAttribute("href", group);
    await shot(leader, "05-thong-bao-truong-nhom");
    console.log("M08 PASS");
    await go(p, "/notifications");
    await alert.locator("a").click();
    await leader.waitForURL("**" + group);
    const lr = leader
      .locator("div.rounded-xl.border")
      .filter({ hasText: name })
      .filter({ has: btn(leader, "Chấp nhận") });
    await expect(lr).toHaveCount(1);
    await shot(leader, "06-duyet-don");
    await lr.getByRole("button", { name: "Chấp nhận" }).click();
    await txt(leader, "Thành viên đã được thêm").first().waitFor();
    await leader.reload();
    await expect(lr).toHaveCount(0);
    await expect(txt(leader, "Thành viên (2)").first()).toBeVisible();
    await expect(txt(leader, name).first()).toBeVisible();
    console.log("M09 PASS");
    const accepted = p
      .locator("li")
      .filter({ hasText: "được chấp nhận" })
      .filter({ hasText: "UniMate Mobile QA" });
    await expect(accepted).toHaveCount(1, { timeout: 16000 });
    await p.reload();
    await expect(accepted).toHaveCount(1);
    await expect(accepted.locator("a")).toHaveAttribute("href", group);
    await shot(p, "07-da-duyet");
    await accepted.getByRole("button", { name: "Đánh dấu đã đọc" }).click();
    await expect(p.getByRole("tab", { name: "Chưa đọc (0)" })).toBeVisible();
    await p.reload();
    await expect(p.getByRole("tab", { name: "Chưa đọc (0)" })).toBeVisible();
    await go(p, "/my-groups");
    await expect(txt(p, "UniMate Mobile QA").first()).toBeVisible();
    await go(p, "/messages?c=" + local.group);
    await expect(p.getByLabel("Nội dung tin nhắn")).toBeVisible();
    console.log("M10 PASS");
    await go(leader, "/notifications");
    await leader.reload();
    await expect(alert).toHaveCount(1);
    await expect(alert.getByRole("button", { name: "Đánh dấu đã đọc" })).toHaveCount(0);
    console.log("M11 PASS");
    await go(p, "/profile");
    await inp(p, "bio").fill("Thử hồ sơ ban đầu");
    await btn(p, "TypeScript").first().click();
    await btn(p, "Lưu thay đổi").click();
    await txt(p, "Đã cập nhật hồ sơ").first().waitFor();
    await p.reload();
    await expect(inp(p, "bio")).toHaveValue("Thử hồ sơ ban đầu");
    await expect(btn(p, "TypeScript").first()).toHaveAttribute("aria-pressed", "false");
    local.legacyProfile = false;
    console.log("M12 PASS restored profile without 0014 RPC, fixture disposed at shutdown");
  }
  async function notificationsAndRecovery() {
    const p = await page(1440, 900);
    await login(p, local.student);
    await checkLoginNotice(p);
    await go(p, "/notifications");
    const count = (n) => p.getByRole("tab", { name: "Chưa đọc (" + n + ")" });
    await expect(count(61)).toBeVisible();
    await btn(p, "Đánh dấu đã đọc").first().click();
    await expect(count(60)).toBeVisible();
    await p.reload();
    await expect(count(60)).toBeVisible();
    await expect(notices(p)).toHaveCount(6);
    await btn(p, "Trang sau").click();
    await expect(notices(p).first()).toContainText("Thông báo học phần 7");
    await expect(pagePicker(p)).toHaveValue("2");
    await btn(p, "Trang trước").click();
    await expect(pagePicker(p)).toHaveValue("1");
    await pagePicker(p).selectOption("11");
    await expect(notices(p)).toHaveCount(1);
    await expect(notices(p).first()).toContainText("Thông báo học phần 61");
    await expect(btn(p, "Trang sau")).toBeDisabled();
    await count(60).click();
    await expect(pagePicker(p)).toHaveValue("1");
    await expect(notices(p).first()).toContainText("Thông báo học phần 2");
    await pagePicker(p).selectOption("10");
    await expect(notices(p).last()).toContainText("Thông báo học phần 61");
    const phone = await page(360, 800);
    await login(phone, local.student);
    await go(phone, "/notifications");
    await phone.getByRole("tab", { name: "Chưa đọc (60)" }).click();
    await pagePicker(phone).selectOption("10");
    await expect(notices(phone).last()).toContainText("Thông báo học phần 61");
    await btn(p, "Đọc tất cả").click();
    await expect(count(0)).toBeVisible();
    await expect(pagePicker(p)).toHaveCount(0);
    // The other session still has a page that no longer exists.
    await phone.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(txt(phone, "Không có thông báo chưa đọc")).toBeVisible();
    await expect(phone.getByRole("tab", { name: "Chưa đọc (0)" })).toBeVisible();
    await expect(pagePicker(phone)).toHaveCount(0);
    await p.reload();
    await expect(count(0)).toBeVisible();

    console.log("notifications persisted");
    const rule = "**/rest/v1/notifications*";
    await p.route(rule, (r) =>
      r.fulfill({ status: 503, body: "{}", headers: { "Access-Control-Allow-Origin": baseURL } }),
    );
    await count(0).click();
    await expect(btn(p, "Thử lại")).toBeVisible({ timeout: 13000 });
    await p.unroute(rule);
    await btn(p, "Thử lại").click();
    await expect(txt(p, "Không có thông báo chưa đọc")).toBeVisible();
    console.log("C04 PASS");
    await go(p, "/admin");
    await p.waitForURL(/dashboard/);
    console.log("student redirected:", new URL(p.url()).origin, new URL(p.url()).pathname);
    await btn(p, "Đăng xuất").first().click();
    await p.waitForURL(/login/);
    await p.goto("/settings");
    await p.waitForURL(/login/);
    console.log("logout PASS");
    const b = await page();
    await go(b, "/forgot-password");
    await inp(b, "email").fill(applicant.student);
    await submit(b);
    await txt(b, "Nếu email tồn tại").first().waitFor();
    const mail = getMail();
    assert.equal(mail.type, "recovery");
    assert.equal(mail.email, applicant.student);
    await b.goto(mail.link);
    await b.waitForURL(/reset-password/);
    const pwd = local.password + "New";
    for (const field of ["password", "confirmPassword"]) await inp(b, field).fill(pwd);
    await submit(b);
    await b.waitForURL(/dashboard/);
    await b.context().clearCookies();
    await b.goto(mail.link);
    await b.waitForURL(/login\?reason=auth_callback_failed/);
    await b.goto(baseURL + "/auth/callback?type=recovery&token_hash=expired");
    await b.waitForURL(/login\?reason=auth_callback_failed/);
    await login(b, applicant.student, pwd);
    await b.waitForURL(/dashboard/);
    console.log("B01 PASS mock recovery, reused, invalid, new login");
  }
  async function offline() {
    const student = applicant.student;
    const p = await page(),
      b = await page(360, 800);
    await login(b, local.leader);
    for (const [actor, id, pwd, kind] of [
      [local.student, local.conv, local.password, "DM"],
      [student, local.group, local.password + "New", "group"],
    ]) {
      await p.context().clearCookies();
      await login(p, actor, pwd);
      const url = "/messages?c=" + id;
      await Promise.all([go(p, url), go(b, url)]);
      const input = (x) => x.getByLabel("Nội dung tin nhắn");
      await expect(input(p)).toBeEnabled();
      await expect(input(b)).toBeEnabled();
      const msg = kind === "DM" ? "Mình đã gửi bản thiết kế rồi nhé." : "Nhóm mình họp lúc 19 giờ nhé!";
      const reply = kind === "DM" ? "Mình sẽ xem phần trang chủ." : "Mình đã xem lịch nhóm.";
      const count = (x, t) => x.getByRole("log", { name: "Lịch sử tin nhắn" }).getByText(t, { exact: true });
      await p.context().setOffline(true);
      await input(p).fill(msg);
      await btn(p, "Gửi tin nhắn").click();
      await expect(btn(p, "Thử lại")).toBeVisible();
      await input(b).fill(reply);
      await btn(b, "Gửi tin nhắn").click();
      await expect(count(b, reply)).toHaveCount(1);
      await p.context().setOffline(false);
      await btn(p, "Thử lại").click();
      await expect(count(b, msg)).toHaveCount(1, { timeout: 16000 });
      await expect(count(p, reply)).toHaveCount(1, { timeout: 16000 });
      await Promise.all([p.reload(), b.reload()]);
      for (const x of [p, b]) for (const t of [msg, reply]) await expect(count(x, t)).toHaveCount(1);
      await shot(p, "chat-" + kind);
      if (kind === "DM") {
        // Fill two older pages, including equal timestamps, and verify cursor pagination on a fresh load.
        sql(`insert into messages(conversation_id,sender_id,client_message_id,body,created_at)
     select '${local.conv}',id,gen_random_uuid(),'Lịch sử '||n,now()-interval '1 hour'
      from auth.users cross join generate_series(1,62)n where email='leader@example.test'`);
        await p.reload();
        const older = btn(p, "Tải tin nhắn cũ hơn");
        await expect(older).toBeVisible();
        await older.click();
        await expect(p.getByRole("log").getByText(/^Lịch sử /)).toHaveCount(58);
        await older.click();
        await expect(p.getByRole("log").getByText(/^Lịch sử /)).toHaveCount(62);
        await expect(older).toHaveCount(0);
      }
      console.log(kind, "offline, retry, sync, reload PASS");
    }
  }
  async function catalog() {
    const p = await page();
    await login(p, local.student);
    for (const [query, expected] of [
      ["?credits=0", "Môn học (4)"],
      ["?q=lap+trinh+web", "CMP175"],
      ["?recruiting=1", "Môn học (1)"],
    ]) {
      await go(p, "/courses" + query);
      await expect(txt(p, expected).first()).toBeVisible();
    }
    await go(p, "/courses");
    const searchBox = p.getByRole("combobox", { name: "Tìm kiếm học phần" });
    await searchBox.fill("lap trinh web");
    await p.getByRole("option", { name: /CMP175/ }).click();
    await expect(courseRows(p)).toHaveCount(1);
    await searchBox.fill("");
    await p.getByLabel("Lọc theo nhóm học phần").selectOption("korean");
    const documentBefore = await p.evaluateHandle(() => document);
    await btn(p, "Lọc").click();
    await expect(p.getByText("KOR101", { exact: true })).toBeVisible();
    assert.ok(await documentBefore.evaluate(doc => doc === document));
    const courseLinks = p.locator('a[href^="/courses/"]');
    const ids = new Set();
    await go(p, "/courses");
    for (let i = 1; i <= 12; i++) {
      if (i > 1) await p.getByRole("link", { name: "Trang sau" }).click();
      await expect(pagePicker(p)).toHaveValue(String(i));
      await expect(courseRows(p)).toHaveCount(i === 12 ? 3 : 5);
      (await courseRows(p).evaluateAll((links) => links.map((l) => l.getAttribute("href")))).forEach((h) =>
        ids.add(h),
      );
    }
    assert.equal(ids.size, 58);
    await expect(btn(p, "Trang sau")).toBeDisabled();
    await pagePicker(p).selectOption("2");
    await expect(pagePicker(p)).toHaveValue("2");
    await p.reload();
    await expect(pagePicker(p)).toHaveValue("2");
    await p.getByRole("link", { name: "Trang trước" }).click();
    await expect(pagePicker(p)).toHaveValue("1");
    await go(p, "/courses?page=99&credits=0");
    await expect(courseRows(p)).toHaveCount(4);
    await expect(pagePicker(p)).toHaveCount(0);
    for (const [code, type] of [
      ["CMP436", "specialized"],
      ["CMP497", "graduation"],
    ]) {
      await go(p, "/courses?q=" + code);
      await expect(txt(p, code).first()).toBeVisible();
      await courseLinks.first().click();
      await p.waitForURL(/courses\//);
      await expect(p.locator('a[href="/projects/new?type=' + type + '"]').first()).toBeVisible();
    }
    console.log("B02 PASS");
    const admin = await page(1440, 900);
    await login(admin, local.admin);
    await go(admin, "/admin/courses");
    const codes = new Set();
    for (let i = 1; i <= 10; i++) {
      if (i > 1) await btn(admin, "Trang sau").click();
      await expect(pagePicker(admin)).toHaveValue(String(i));
      await expect(catalogSwitches(admin)).toHaveCount(i === 10 ? 4 : 6);
      const labels = await catalogSwitches(admin).evaluateAll((els) => els.map((el) => el.ariaLabel));
      labels.forEach((label) => codes.add(label));
    }
    assert.equal(codes.size, 58);
    await expect(btn(admin, "Trang sau")).toBeDisabled();
    await btn(admin, "Trang trước").click();
    await expect(pagePicker(admin)).toHaveValue("9");
    const category = admin.getByLabel("Lọc theo nhóm học phần");
    await category.selectOption("project");
    await expect(catalogSwitches(admin)).toHaveCount(2);
    await expect(pagePicker(admin)).toHaveCount(0);
    await category.selectOption("all");
    await expect(pagePicker(admin)).toHaveValue("1");
    await pagePicker(admin).selectOption("10");
    const search = admin.getByLabel("Tìm kiếm học phần");
    await search.fill("CMP175");
    await expect(catalogSwitches(admin)).toHaveCount(1);
    const sw = admin.getByRole("switch", { name: "Cho phép mở nhóm học vượt cho CMP175" });
    await expect(sw).toBeChecked();
    for (const checked of [false, true]) {
      await sw.click();
      await expect(txt(admin, "Đã cập nhật CMP175").first()).toBeVisible();
      await admin.reload();
      await search.fill("CMP175");
      await expect(sw).toBeChecked({ checked });
      await go(p, "/courses/" + local.course);
      const enabled = await p
        .getByRole("link", { name: "Mở nhóm học vượt", exact: true })
        .first()
        .isVisible();
      console.log("CMP175", checked, enabled);
      assert.equal(enabled, checked);
    }
    await go(admin, "/admin");
    await expect(txt(admin, "Cập nhật · Học phần")).toHaveCount(2);
    await expect(
      admin.getByRole("navigation", { name: "Chỉ số quản trị" }).getByRole("link", { name: /Chờ duyệt.*0/ }),
    ).toBeVisible();
    await go(admin, "/admin/approvals");
    await expect(admin.getByRole("tab", { name: /Chờ duyệt.*0/ })).toBeVisible();
    console.log("C05 toggle after reload PASS");
  }
  async function lifecycle() {
    const student = await page();
    const leader = await page(1440, 900);
    await login(student, local.student);
    await login(leader, local.leader);
    const project = "/projects/" + local.project;
    for (const outcome of ["withdraw", "reject"]) {
      await go(student, project);
      await inp(student, "joinMessage").fill("Mình có thể phụ trách giao diện web.");
      await btn(student, "Gửi yêu cầu tham gia").click();
      await expect(btn(student, "Rút yêu cầu tham gia")).toBeVisible();
      await go(leader, project);
      const item = leader
        .locator("div.rounded-xl.border")
        .filter({ hasText: "Mai Anh" })
        .filter({ has: btn(leader, "Chấp nhận") });
      await expect(item).toHaveCount(1);
      if (outcome === "withdraw") {
        await btn(student, "Rút yêu cầu tham gia").click();
        await expect(inp(student, "joinMessage")).toBeVisible();
      } else {
        await item.getByRole("button", { name: "Từ chối" }).click();
        await inp(leader, "reject-note").fill("Đã đủ thành viên phụ trách giao diện.");
        await btn(leader, "Xác nhận từ chối").click();
        await expect(txt(leader, "Đã từ chối yêu cầu tham gia").first()).toBeVisible();
      }
      await Promise.all([student.reload(), leader.reload()]);
      await expect(inp(student, "joinMessage")).toBeVisible();
      await expect(item).toHaveCount(0);
      await expect(txt(leader, "Thành viên (2)").first()).toBeVisible();
      await go(student, "/dashboard");
      await expect(txt(student, "Đã gửi đơn vào UniMate Mobile QA")).toHaveCount(0);
      await go(student, "/messages?c=" + local.group);
      await expect(txt(student, "Hội thoại không còn khả dụng.")).toBeVisible();
      await expect(student.getByLabel("Nội dung tin nhắn")).toHaveCount(0);
    }
    await go(student, "/my-groups");
    await expect(student.getByRole("tab", { name: "Yêu cầu (0 chờ)" })).toBeVisible();
    await go(student, "/notifications");
    await expect(student.locator("li").filter({ hasText: "đã bị từ chối" })).toHaveCount(1);
    console.log("B06 withdrawn and rejected in two contexts PASS");

    await go(student, "/recruitment?postType=recruiting_members");
    await expect(txt(student, "Tìm đồng đội cùng làm dự án")).toHaveCount(0);
    await go(student, "/recruitment?postType=seeking_group");
    await expect(txt(student, "Tìm đồng đội cùng làm dự án").first()).toBeVisible();
    const applicantPage = await page(1280, 800);
    await login(applicantPage, applicant.student, local.password + "New");
    async function invites(x) {
      await go(x, "/messages");
      await x.getByRole("tab", { name: /Lời mời/ }).click();
    }
    for (const state of ["cancel", "decline", "accept"]) {
      await go(applicantPage, "/recruitment");
      await btn(applicantPage, "Liên hệ").click();
      await inp(applicantPage, "contact-msg").fill("Cùng trao đổi về nhóm đồ án " + state);
      await btn(applicantPage, "Gửi lời mời").click();
      await expect(txt(applicantPage, "Đã gửi lời mời kết nối trò chuyện").first()).toBeVisible();
      await invites(leader);
      await expect(btn(leader, "Chấp nhận")).toHaveCount(1);
      if (state === "cancel") {
        await invites(applicantPage);
        await btn(applicantPage, "Hủy lời mời").click();
        await expect(txt(applicantPage, "Đã hủy lời mời").first()).toBeVisible();
      } else {
        await btn(leader, state === "accept" ? "Chấp nhận" : "Từ chối").click();
        await expect(
          txt(leader, state === "accept" ? "Đã chấp nhận kết nối" : "Đã từ chối yêu cầu").first(),
        ).toBeVisible();
      }
      await invites(leader);
      await expect(btn(leader, "Chấp nhận")).toHaveCount(0);
      await invites(applicantPage);
      await expect(btn(applicantPage, "Hủy lời mời")).toHaveCount(0);
      assert.equal(
        sql("select count(*) from conversations where conversation_type='direct'"),
        state === "accept" ? "2" : "1",
      );
    }
    console.log("C01 contact cancellation, rejection and acceptance PASS");
    const admin = await page(1440, 900);
    await login(admin, local.admin);
    await go(admin, "/admin/users");
    const row = admin.getByRole("row").filter({ hasText: "Mai Anh" });
    for (const lock of [true, false]) {
      await row.getByRole("button", { name: lock ? "Khóa" : "Mở khóa", exact: true }).click();
      await inp(admin, "user-status-reason").fill("Kiểm tra tài khoản cục bộ");
      await btn(admin, "Xác nhận").click();
      await expect(
        txt(admin, lock ? "Đã tạm khóa tài khoản" : "Đã kích hoạt lại tài khoản").first(),
      ).toBeVisible();
      await admin.reload();
      await expect(row.getByRole("button", { name: lock ? "Mở khóa" : "Khóa", exact: true })).toBeVisible();
      if (lock) {
        await student.goto("/profile");
        await student.waitForURL(/login.*suspended/);
      } else {
        await student.context().clearCookies();
        await login(student, local.student);
        await go(student, "/profile");
        await expect(inp(student, "bio")).toBeVisible();
      }
    }
    console.log("C07 lock and restore PASS");
  }
  async function guest() {
    const p = await page(390);
    for (const [url, name] of [
      ["/projects", "UniMate Mobile QA"],
      ["/projects/" + local.project, "UniMate Mobile QA"],
      ["/courses?tab=groups", "Lập trình Web học kỳ hè"],
      ["/courses/" + local.course, "Lập trình Web học kỳ hè"],
      ["/recruitment", "Tìm đồng đội cùng làm dự án"],
      ["/help", "Bạn cần hỗ trợ gì?"],
      ["/resources", "Nền tảng phát triển web"],
      ["/events", "UniMate Mobile QA"],
    ]) {
      await go(p, url);
      await expect(txt(p, name).first()).toBeVisible();
      await expect(txt(p, "Trần Minh")).toHaveCount(0);
      if (url === "/projects" || url === "/recruitment") {
        const doc = await p.evaluateHandle(() => document);
        const search = p.getByLabel(url === "/projects" ? "Tìm kiếm nhóm đồ án" : "Tìm kiếm bài đăng");
        await search.fill("zznomatch");
        await p.waitForURL(/q=zznomatch/);
        await expect(search).toBeFocused();
        await search.fill("");
        await p.waitForURL(baseURL + url);
        await expect(txt(p, name).first()).toBeVisible();
        assert.ok(await doc.evaluate(old => old === document));
      }
    }
  }
  async function campus() {
    const student = await page(360, 800);
    const admin = await page(1440, 900);
    const peer = await page(390);
    await login(student, local.student);
    await login(admin, local.admin);
    await login(peer, local.leader);
    await go(student, "/");
    await student.getByRole("link", {name: "Kỹ thuật phần mềm", exact: true}).click();
    await student.waitForURL(/projects\?majorId=/);
    assert.equal(await student.getByLabel("Lọc theo ngành học").inputValue(), new URL(student.url()).searchParams.get("majorId"));
    await go(student, "/projects");
    const doc = await student.evaluateHandle(() => document);
    await btn(student, "Gợi ý cho tôi").click();
    await student.waitForURL(/sort=match/);
    const group = student.getByRole("article").filter({ hasText: "UniMate Mobile QA" });
    await group.locator("summary").click();
    await expect(group.locator("p").filter({ hasText: "Còn thiếu" })).toContainText("TypeScript");
    await btn(student, "Bộ lọc").click();
    await student.getByLabel("Lọc theo vai trò cần tuyển").fill("Backend");
    await student.waitForURL(/role=Backend/);
    await expect(group).toBeVisible();
    assert.ok(await doc.evaluate(old => old === document));
    await go(student, "/courses/" + local.course);
    await student.locator("main").getByRole("link", { name: "Tài liệu", exact: true }).click();
    await student.waitForURL(/resources\?course=CMP175/);
    await expect(student.getByLabel("Chọn học phần")).toHaveValue(local.course);
    const privateTitle = "Ôn tập lập trình web tuần 2";
    await btn(student, "Thêm tài liệu").click();
    const form = student.getByRole("dialog");
    await form.locator('[name="title"]').fill(privateTitle);
    await form.locator('[name="url"]').fill("http://example.test/lesson");
    await btn(form, "Lưu").click();
    await expect(form.getByRole("alert")).toBeVisible();
    await form.locator('[name="url"]').fill("https://example.test/lesson");
    await btn(form, "Lưu").click();
    await expect(txt(student, privateTitle)).toBeVisible();
    await student.reload();
    await expect(txt(student, privateTitle)).toBeVisible();
    await go(peer, "/resources");
    await expect(txt(peer, privateTitle)).toHaveCount(0);
    await go(admin, "/resources");
    await expect(txt(admin, privateTitle)).toHaveCount(0);
    await student.getByLabel("Tìm tài liệu").fill("on tap");
    await expect(student.getByRole("article")).toHaveCount(1);
    student.once("dialog", dialog => dialog.accept());
    await btn(student, "Xóa " + privateTitle).click();
    await expect(txt(student, privateTitle)).toHaveCount(0);
    await student.reload();
    await expect(txt(student, privateTitle)).toHaveCount(0);
    const event = "Workshop thiết kế giao diện";
    await go(student, "/events");
    await btn(student, "Thêm sự kiện").click();
    await form.locator('[name="title"]').fill(event);
    await form.locator('[name="url"]').fill("https://example.test/workshop");
    await form.locator('[name="date"]').fill(new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 10));
    await form.locator('[name="share"]').check();
    await btn(form, "Lưu").click();
    await expect(txt(student, event)).toBeVisible();
    await go(peer, "/events");
    await expect(txt(peer, event)).toHaveCount(0);
    await go(admin, "/admin/approvals");
    await admin.getByRole("link", { name: "Duyệt sự kiện" }).click();
    await expect(btn(admin, "Chờ duyệt")).toHaveAttribute("aria-pressed", "true");
    await expect(txt(admin, event)).toBeVisible();
    await btn(admin, "Duyệt").click();
    await expect(txt(admin, event)).toHaveCount(0);
    await peer.reload();
    const entry = peer.getByRole("article").filter({ hasText: event });
    await expect(entry).toBeVisible();
    const [download] = await Promise.all([peer.waitForEvent("download"), btn(entry, "Tải lịch").click()]);
    assert.ok(download.suggestedFilename().endsWith(".ics"));
    assert.equal(await download.failure(), null);
    console.log("Campus: matching, private links, review, calendar + reload PASS");
  }

  async function exchange() {
    const seller = await page(390), buyer = await page(360,800), admin = await page(1440,900);
    await login(seller,local.leader);
    await login(buyer,local.student);
    await login(admin,local.admin);
    for (const width of [320,1440]) {
      await admin.setViewportSize({width,height:840});
      await go(admin,"/admin");
      await expect(admin.locator('[data-testid="theme-toggle"]:visible')).toBeInViewport({ratio:1});
      await expect(admin.locator('[data-testid="locale-toggle"]:visible')).toBeInViewport({ratio:1});
    }
    await go(seller,"/market");
    await btn(seller,"+ Đăng bán").click();
    await seller.locator('input[name=title]').fill("Giáo trình Cơ sở dữ liệu");
    await seller.locator('select[name=category]').selectOption({label:"Giáo trình"});
    await seller.locator('input[name=price]').fill("55000");
    await seller.locator('input[name=qty]').fill("4");
    await seller.locator('textarea[name=body]').fill("Sách còn mới, giao tại thư viện.");
    await seller.locator("input[type=file]").setInputFiles(["src/app/apple-icon.png","public/books/illustrations.png"]);
    await btn(seller,"Gửi duyệt").click();
    await expect(txt(seller,"Chờ duyệt")).toBeVisible();
    await go(admin,"/admin/market");
    await btn(admin,"Sản phẩm").click();
    await btn(admin,"Duyệt bán").click();
    await expect(txt(admin,"Đã lưu thay đổi")).toBeVisible();
    await go(buyer,"/market");
    await buyer.locator("main article a").first().click();
    await btn(buyer,"Ảnh 2").click();
    await buyer.locator("main img").first().evaluate(img=>img.decode());
    await go(buyer,"/market");
    await btn(buyer,"Thêm vào giỏ").click();
    await btn(buyer,"Xem giỏ hàng").click();
    await btn(buyer,"Tăng số lượng").click();
    await expect(txt(buyer,"Tổng cộng · 110.000")).toBeVisible();
    await buyer.locator('[name=meeting]').fill("Thư viện lúc 16h");
    await buyer.locator('[name=method]').selectOption("fail");
    await btn(buyer,"Xác nhận đặt hàng").click();
    await expect(txt(buyer,"Thanh toán thất bại")).toBeVisible();
    await buyer.locator('[name=method]').selectOption("demo");
    await buyer.evaluate(()=>window.scrollTo(0,0));
    await buyer.waitForFunction(()=>document.querySelector("canvas")?.width===208);
    await shot(buyer,"market-cart");
    await btn(buyer,"Xác nhận đặt hàng").click();
    await expect(txt(buyer,"Đã đặt hàng")).toBeVisible();
    await go(seller,"/market");
    await btn(seller,"Đơn bán").click();
    await btn(seller,"Xác nhận đơn").click();
    await expect(txt(seller,"Đã xác nhận · Không thu tiền")).toBeVisible();
    await go(buyer,"/market");
    await btn(buyer,"Đơn mua").click();
    buyer.once("dialog",d=>d.accept());
    await btn(buyer,"Đã nhận hàng").click();
    const file=buyer.waitForEvent("download");await btn(buyer,"Tải phiếu PDF").click();assert.ok((await file).suggestedFilename().endsWith(".pdf"));
    await buyer.getByLabel("Nhận xét").fill("Sách đúng mô tả.");
    await btn(buyer,"Gửi đánh giá").click();
    await expect(txt(buyer,"Đã lưu thay đổi")).toBeVisible();
    await go(admin,"/admin/market");
    await expect(txt(admin,"110.000")).toBeVisible();
    await shot(admin,"market-report");
    const download=admin.waitForEvent("download");
    await btn(admin,"Xuất Excel").click();
    assert.ok((await download).suggestedFilename().endsWith(".xlsx"));
    await buyer.route("https://vietqr.app/**", route => route.fulfill({
      contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><text x="4" y="80">TEST ONLY</text></svg>',
    }));
    await go(buyer, "/market");
    await btn(buyer, "Thêm vào giỏ").click();
    await btn(buyer, "Xem giỏ hàng").click();
    await buyer.locator('[name=meeting]').fill("Thư viện lúc 18h");
    await buyer.locator('[name=method]').selectOption("sepay");
    await btn(buyer, "Xác nhận đặt hàng").click();
    const qr = buyer.getByRole("img",{name:/QR chuyển khoản/});
    await expect(qr).toBeVisible();
    const params = new URL(await qr.getAttribute("src")).searchParams;
    assert.equal(params.get("amount"),"55000");
    assert.match(params.get("des"),/^UM[A-F0-9]{12}$/);
    await expect(buyer.getByRole("timer")).toContainText(/1[45]:/);
    const remaining = async () => {
      const [minutes, seconds] = (await buyer.getByRole("timer").innerText()).trim().split(":").map(Number);
      return minutes * 60 + seconds;
    };
    const initialSeconds = await remaining();
    await btn(buyer, "Khám phá").click();
    await buyer.waitForTimeout(1600);
    await btn(buyer, "Đơn mua").click();
    await expect(qr).toBeVisible();
    assert.ok(await remaining() < initialSeconds, "Changing tabs must not restart a QR countdown");
    await go(buyer,"/market?orders=buy");
    await expect(qr).toBeVisible();
    assert.equal(new URL(await qr.getAttribute("src")).searchParams.get("des"), params.get("des"));
    assert.ok(await buyer.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const body = JSON.stringify({id: 204, gateway:"TestBank", accountNumber:"000000000", transferType:"in",
      transferAmount:55000, content:params.get("des"), referenceCode:"local-ref",
      transactionDate:new Date(Date.now()+7*3600000).toISOString().slice(0,19).replace("T"," ")});
    const ts = String(Math.floor(Date.now()/1000));
    const signature = createHmac("sha256", local.webhookKey).update(ts+"."+body).digest("hex");
    for (let i=0;i<2;i++) {
      const response=await fetch(baseURL+"/api/sepay/webhook",{method:"POST",body,headers:{
        "Content-Type":"application/json","X-SePay-Timestamp":ts,"X-SePay-Signature":"sha256="+signature}});
      assert.equal(response.status,201);
    }
    await expect(txt(buyer,"Đã thanh toán SePay").first()).toBeVisible({timeout:15000});
    await expect(qr).toHaveCount(0);
    await go(admin,"/admin/market");
    await expect(txt(admin,"SePay · 55.000")).toBeVisible();
    await btn(admin,"Giao dịch SePay").click();
    await expect(txt(admin,"local-ref")).toHaveCount(1);
    await go(seller,"/market?orders=sell");
    await btn(seller,"Xác nhận đơn").click();
    await expect(txt(seller,"Đã xác nhận · Đã thanh toán SePay")).toBeVisible();
    await go(buyer,"/market?orders=buy");
    buyer.once("dialog",d=>d.accept());
    await btn(buyer,"Đã nhận hàng").click();
    await expect(txt(buyer,"Đã nhận hàng · Đã thanh toán SePay")).toBeVisible();
    await admin.getByLabel("Lọc giao dịch").selectOption("due");
    await admin.getByLabel("Mã giao dịch đã trả người bán").fill("BANK-OUT-001");
    admin.once("dialog",d=>d.accept());
    await btn(admin,"Ghi nhận đã trả").click();
    await expect(txt(admin,"Đã ghi nhận trả người bán.")).toBeVisible();
    await admin.getByLabel("Lọc giao dịch").selectOption("settled");
    await expect(txt(admin,"Đã trả người bán · BANK-OUT-001")).toBeVisible();
    const unknown = JSON.stringify({...JSON.parse(body), id:205, referenceCode:"unmatched", content:"Missing code"});
    const secondSignature = createHmac("sha256", local.webhookKey).update(ts+"."+unknown).digest("hex");
    const review = await fetch(baseURL+"/api/sepay/webhook",{method:"POST",body:unknown,headers:{
      "Content-Type":"application/json","X-SePay-Timestamp":ts,"X-SePay-Signature":"sha256="+secondSignature}});
    assert.equal(review.status,201);
    await admin.getByLabel("Lọc giao dịch").selectOption("review");
    await expect(txt(admin,"Sai hoặc thiếu mã đơn")).toBeVisible();
    await admin.getByLabel("Mã xử lý hoặc hoàn tiền").fill("REFUND-205");
    admin.once("dialog",d=>d.accept());
    await btn(admin,"Đã đối soát").click();
    await expect(txt(admin,"Đã lưu đối soát.")).toBeVisible();
    await admin.getByLabel("Lọc giao dịch").selectOption("reviewed");
    await expect(txt(admin,"Đã đối soát · REFUND-205")).toBeVisible();
    console.log("SePay signed callback + replay + mobile refresh + admin PASS");
    await go(buyer,"/recruitment");
    await buyer.getByRole("link",{name:"Xem bài đăng"}).first().click();
    await buyer.waitForURL(/recruitment\//);
    await buyer.getByLabel("Viết bình luận").fill("Mình quan tâm dự án.");
    await btn(buyer,"Gửi bình luận").click();
    await expect(txt(buyer,"Mình quan tâm dự án.")).toBeVisible();
    await go(seller,buyer.url());
    await btn(seller,"Trả lời").click();
    await seller.getByLabel("Viết trả lời").fill("Chào bạn!");
    await btn(seller,"Gửi bình luận").last().click();
    await expect(txt(seller,"Chào bạn!")).toBeVisible();
    sql(readFileSync("scripts/seed_market_books.sql","utf8"));
    await go(buyer,"/market");await expect(buyer.locator("main article")).toHaveCount(6);
    await buyer.locator("main article").first().getByRole("button",{name:"Thêm vào giỏ"}).click();
    await btn(buyer,"Xem giỏ hàng").click();await expect(buyer.locator("textarea[name=meeting]")).toHaveCount(0);
    await expect(buyer.locator('option[value=sepay]')).toHaveCount(0);
    const checkoutUrl = "https://pay-sandbox.sepay.vn/v1/checkout/init";
    await buyer.route("https://*.sepay.vn/**", route => route.fulfill({
      contentType: "text/html", body: "<p>Intercepted sandbox form</p>",
    }));
    const basketTotal = (await buyer.getByText(/Tổng cộng ·/).first().innerText()).replace(/\D/g, "");
    await buyer.locator('[name=method]').selectOption("sandbox");
    await expect(buyer.locator("main")).not.toContainText(/Sandbox|Ví thử|\[Mẫu\]|UniMate Demo|mô phỏng/i);
    const post = buyer.waitForRequest(checkoutUrl);
    await btn(buyer, "Mở QR SePay").click();
    const checkout = await post;
    await buyer.waitForURL(checkoutUrl);
    assert.equal(checkout.method(), "POST");
    const fields = new URLSearchParams(checkout.postData());
    assert.equal(fields.get("payment_method"), "BANK_TRANSFER");
    assert.equal(fields.get("merchant"), "local-test-merchant");
    assert.equal(fields.get("currency"), "VND");
    assert.equal(fields.get("order_amount"), basketTotal);
    const invoice = fields.get("order_invoice_number");
    assert.match(invoice, /^UMTEST[A-F0-9]{20}$/);
    assert.ok(!checkout.postData().includes(local.merchantSecret) && !checkout.postData().includes(local.sandboxIpn));
    const signed = [...fields].filter(([k])=>k!=="signature").map(([k,v])=>k+"="+v).join(",");
    assert.equal(fields.get("signature"), createHmac("sha256",local.merchantSecret).update(signed).digest("base64"));
    for (const result of ["cancel","error","success"]) {
      const back = fields.get(result+"_url");
      assert.equal(back,baseURL+"/market?orders=buy&sandbox="+invoice+"&payment="+result);
      await go(buyer,back);
      await expect(txt(buyer,result==="cancel" ? "Bạn đã rời trang thanh toán" :
        result==="error" ? "SePay báo lỗi" : "Đang chờ SePay xác nhận")).toBeVisible();
    }
    const ipn = (amount, secret) => fetch(baseURL+"/api/sepay/sandbox/ipn", {
      method:"POST", headers:{"Content-Type":"application/json","X-Secret-Key":secret},
      body:JSON.stringify({ notification_type:"ORDER_PAID", timestamp:Math.floor(Date.now()/1000),
        order:{ order_id:"PG-01",order_status:"CAPTURED",order_currency:"VND",order_amount:amount+".00",order_invoice_number:invoice },
        transaction:{ payment_method:"BANK_TRANSFER",transaction_id:"TX-01",transaction_type:"PAYMENT",
          transaction_status:"APPROVED",transaction_amount:amount,transaction_currency:"VND" } }),
    });
    assert.equal((await ipn(basketTotal,local.merchantSecret)).status,401);
    assert.equal((await ipn("1",local.sandboxIpn)).status,422);
    const purchased = buyer.locator("main article").filter({hasText:invoice.slice(-8)});
    await expect(purchased).toHaveCount(0);
    await expect(btn(buyer,"Giỏ hàng (1)")).toBeVisible();
    for (let n=0;n<2;n++) assert.equal((await ipn(basketTotal,local.sandboxIpn)).status,200);
    await expect(txt(buyer,"SePay · Xác nhận thành công").first()).toBeVisible({timeout:15000});
    await expect(btn(buyer,"Giỏ hàng (0)")).toBeVisible();
    await expect(purchased).toHaveCount(1);
    await expect(purchased).toContainText("Đã xác nhận · SePay");
    await expect(purchased.getByRole("button",{name:/Hủy đơn|Đã nhận hàng/})).toHaveCount(0);
    await buyer.screenshot({path:path.join(output,"sandbox-order-mobile.png"),animations:"disabled"});
    await buyer.reload();
    await expect(btn(buyer,"Giỏ hàng (0)")).toBeVisible();
    await expect(purchased).toHaveCount(1);
    await buyer.locator("section[role=status] summary").click();
    await expect(txt(buyer, invoice)).toBeVisible();
    await expect(buyer.locator("section").filter({hasText:invoice})).toContainText("SePay · Xác nhận thành công");
    await go(seller,fields.get("success_url"));
    await expect(txt(seller,"Không tìm thấy giao dịch của bạn.")).toBeVisible();
    await expect(seller.locator("main article").filter({hasText:invoice.slice(-8)})).toHaveCount(0);
    await go(buyer,"/market?cart=1");
    await expect(txt(buyer,"Giỏ hàng trống.")).toBeVisible();
    await btn(buyer,"Xem sản phẩm").click();
    await buyer.locator("main article").first().getByRole("button",{name:"Thêm vào giỏ"}).click();
    await btn(buyer,"Xem giỏ hàng").click();
    await expect(txt(buyer,"QR mô phỏng")).toBeVisible();
    console.log("SePay sandbox form, IPN, redirects, isolation and persistence PASS");
    await btn(buyer,"Xác nhận đặt hàng").click();await expect(txt(buyer,"Đã đặt hàng")).toBeVisible();
    await go(buyer,"/market?orders=buy");
    await expect(buyer.getByRole("heading",{name:"SePay · Xác nhận thành công"})).toBeVisible();
    await expect(txt(buyer,"Đã xác nhận · Ví UniMate").first()).toBeVisible();
    await expect(buyer.locator("main")).not.toContainText(/Sandbox|Ví thử|\[Mẫu\]|UniMate Demo|mô phỏng|Đơn mẫu|thanh toán thử/i);
    await shot(buyer,"orders-mobile");
    await buyer.setViewportSize({ width: 1440, height: 900 });
    await shot(buyer,"orders-desktop");
    await buyer.setViewportSize({ width: 360, height: 800 });
    await go(buyer,"/notifications");await expect(txt(buyer,"Đơn #").first()).toBeVisible();
    await expect(txt(buyer,"SePay · Xác nhận thành công")).toBeVisible();
    await expect(buyer.getByRole("tabpanel")).not.toContainText(/Sandbox|Ví thử|\[Mẫu\]|mô phỏng|thanh toán thử/i);
    for (const width of [320,375,1440]) {
      await buyer.setViewportSize({width,height:840});
      await go(buyer,"/market?orders=buy");
      const header = buyer.locator("header").filter({has:buyer.getByTestId("theme-toggle")}).first();
      const theme = header.getByTestId("theme-toggle"), language = header.getByTestId("locale-toggle");
      await expect(theme).toBeInViewport({ratio:1});
      await expect(language).toBeInViewport({ratio:1});
      await expect(header.getByRole("link",{name:"Thông báo"})).toBeInViewport({ratio:1});
      if(width<600)await expect(header.getByRole("button",{name:"Mở menu điều hướng"})).toBeInViewport({ratio:1});
      const bg=()=>buyer.locator("body").evaluate(el=>getComputedStyle(el).backgroundColor);
      const dark=await bg();
      await theme.click();
      await expect.poll(bg).not.toBe(dark);
      await language.click();
      await expect(btn(buyer,"Purchases")).toBeVisible();
      await buyer.reload();
      await expect(buyer.locator("html")).toHaveAttribute("lang","en");
      await expect(buyer.locator("html")).toHaveAttribute("data-theme","light");
      await expect(purchased).toHaveCount(1);
      await expect(purchased).toContainText("Payment code");
      await expect(buyer.getByRole("heading",{name:"SePay · Confirmed"})).toBeVisible();
      await expect(btn(buyer,"Cart (0)")).toBeVisible();
      await buyer.screenshot({path:path.join(output,"preferences-"+width+".png"),animations:"disabled"});
      await go(buyer,"/settings");
      await expect(buyer.getByRole("heading",{name:"Appearance & Language"})).toBeVisible();
      await btn(buyer,"Tiếng Việt").click();
      await expect(buyer.getByRole("heading",{name:"Giao diện & Ngôn ngữ"})).toBeVisible();
      await buyer.getByTestId("theme-toggle").first().click();
      await expect.poll(bg).toBe(dark);
    }
    console.log("Preferences, header controls, language and theme persistence PASS");
    console.log("Marketplace, Excel, reviews and discussions PASS");
  }
  async function review() {
    // Additional examples for the small and large layout checks, only in the disposable DB.
    sql(`insert into campus_items(owner_id, title, event_date, url, visibility)
        select leader_id, 'Ngày hội lập trình sinh viên', current_date+15, 'https://example.test/hackathon', 'published'
        from project_groups where id='${local.project}';
      insert into project_groups(university_id,major_id,term_id,leader_id,title,project_type,summary,recruiting_roles,max_members,moderation_status,recruitment_deadline)
        select university_id,major_id,term_id,leader_id,'Bản đồ góc học tập',project_type,'Cùng xây bản đồ các không gian tự học quanh trường.',array['UI/UX','Frontend'],5,'approved',current_date+3
        from project_groups where id='${local.project}';
      insert into project_group_members(project_group_id,user_id,member_role)
        select id,leader_id,'leader' from project_groups where title='Bản đồ góc học tập';
      insert into project_required_skills(project_group_id,skill_id,requirement_level)
        select p.id,s.id,'required' from project_groups p cross join skills s where p.title='Bản đồ góc học tập' and s.slug='react';
      insert into recruitment_posts(author_id,title,content,post_type,project_group_id,desired_roles,moderation_status)
        select leader_id, 'Cần bạn thiết kế giao diện bản đồ', 'Nhóm mình đang tìm bạn cùng thiết kế trải nghiệm tìm chỗ tự học.', 'recruiting_members',id,array['UI/UX','Frontend'],'approved'
        from project_groups where title='Bản đồ góc học tập';`);
    const results = [],
      errors = [];
    const routes = [
      ["guest", ["login", "register", "forgot-password", "reset-password", "", "privacy", "terms"]],
      [
        "student",
        [
          "dashboard",
          "market",
          "help",
          "resources",
          "events",
          "courses",
          "courses/" + local.course,
          "study-groups",
          "study-groups/new",
          "study-groups/" + local.study,
          "projects",
          "projects/new",
          "projects/" + local.project,
          "my-groups",
          "recruitment",
          "messages?c=" + local.conv,
          "notifications",
          "settings",
          "onboarding",
          "profile",
        ],
      ],
      ["admin", ["admin", "admin/market", "admin/courses", "admin/approvals", "admin/reports", "admin/users"]],
    ];
    await Promise.all(
      routes.map(async ([role, urls]) => {
        const p = await page(360, 800);
        if (role !== "guest") await login(p, local[role]);
        for (const url of urls) {
          const route = "/" + url;
          const name =
            url
              .split("?")[0]
              .replace(/\/[\da-f-]{36}/, "-detail")
              .replaceAll("/", "-") || "home";
          try {
            await p.setViewportSize({ width: 360, height: 800 });
            await go(p, route);
            if (name === "home") {
              for (const [width, height] of [[1648,1080], [390,844]]) {
                await p.setViewportSize({ width, height });
                await p.evaluate(() => document.fonts.ready);
                await p.screenshot({ path: path.join(output, "hero-" + width + ".png"), animations: "disabled" });
              }
            }
            const target = new URL(p.url());
            assert.equal(target.pathname, name === "study-groups" ? "/courses" : route.split("?")[0]);
            if (name === "study-groups") assert.equal(target.searchParams.get("tab"), "groups");
            for (const [width, height] of [
              [360, 800],
              [390, 844],
              [768, 1024],
              [1280, 800],
              [1440, 900],
              [1920, 1080],
            ]) {
              await p.setViewportSize({ width, height });
              await p.waitForTimeout(145);
              if (name === "home") {
                const title = p.locator("h1");
                expect(await title.evaluate(h => Math.round(h.offsetHeight / parseFloat(getComputedStyle(h).lineHeight)))).toBe(2);
              }
              if (name === "courses") await expect(courseRows(p)).toHaveCount(5);
              if (name === "notifications") await expect(notices(p)).toHaveCount(6);
              if (name === "admin-courses") {
                await expect(catalogSwitches(p)).toHaveCount(6);
                const tableFits = await p.getByRole("table").evaluate((table) =>
                  table.scrollWidth <= table.parentElement.clientWidth,
                );
                assert.ok(tableFits, "Course table wider than its container at " + width);
              }
              const result = await p.evaluate(() => {
                const el = document.documentElement;
                const h = document.querySelector("h1");
                return {
                  h1: h?.innerText,
                  icons: ["icon.svg", "favicon.ico", "apple-icon.png"].every((file) =>
                    document.querySelector('link[rel$="icon"][href^="/' + file + '"]'),
                  ),
                  overflow: Math.max(0, el.scrollWidth - el.clientWidth),
                  load: Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
                  bad: /Application error|This page could not be found|Internal Server Error/.test(
                    document.body.innerText,
                  ),
                };
              });
              results.push({ role, name, width, ...result });
              if (result.bad || result.overflow || !result.h1 || !result.icons) errors.push({ role, name, width, ...result });
              if ([360, 1440].includes(width))
                await shot(p, "review/" + width + "/" + name);
            }
          } catch (e) {
            errors.push([role, name, e.message.slice(0, 85)]);
          }
        }
      }),
    );
    writeFileSync(path.join(output, "..", "layouts.json"), JSON.stringify({ results, errors }, null, 2));
    assert.equal(results.length, routes.reduce((n, [, urls]) => n + urls.length * 6, 0));
    console.log("REVIEW", results.length, errors.slice(0, 10));
    assert.deepEqual(errors, []);
  }
}
