import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const web = process.env.WEB_URL || "http://localhost:3000";

test("Đăng nhập hiển thị lỗi tiếng Việt và giữ thời gian chờ do máy chủ trả về", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(10000);
  await page.goto(web + "/login");
  await page.locator("#login-email").fill("student.test@example.com");
  await page.locator("#login-password").fill("example-only");

  for (const [status, json, expected] of [
    [401, { message: "Invalid email or password." }, "Email hoặc mật khẩu không đúng. Vui lòng thử lại."],
    [403, { message: "Account is blocked." }, "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên."],
    [429, { message: "Login is temporarily locked.", lockRemainingSeconds: 42 },
      "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 42 giây."],
    [503, { message: "Service unavailable" }, "Chưa thể đăng nhập. Vui lòng thử lại sau."],
  ]) {
    await page.route("**/api/auth/login", (route) => route.fulfill({ status, json }), { times: 1 });
    await page.locator('button[type="submit"]').click();
    await page.getByText(expected, { exact: true }).waitFor();
    assert.equal(await page.getByText(json.message).count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
});

test("Đổi mật khẩu phân biệt sai mật khẩu hiện tại và dùng lại mật khẩu cũ", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.route("**/api/**", (route) => route.fulfill({ status: 204 }));
  await page.route("**/api/users/me", (route) => route.fulfill({
    json: { accountId: "student", role: "STUDENT", fullName: "Sinh viên", email: "student.test@example.com" },
  }));
  await page.addInitScript(() => localStorage.setItem("hcmute_auth_token", "local-test"));
  await page.goto(web + "/change-password");
  await page.locator("#cp-current-password").fill("ExampleOld1!");
  await page.locator("#cp-new-password").fill("ExampleNew2!");
  await page.locator("#cp-confirm-password").fill("ExampleNew2!");
  for (const [message, expected] of [
    ["Current password is incorrect.", "Mật khẩu hiện tại không đúng."],
    ["New password must be different from current password.", "Mật khẩu mới phải khác mật khẩu hiện tại."],
  ]) {
    await page.route("**/api/auth/change-password", (route) => route.fulfill({
      status: 400, json: { message },
    }), { times: 1 });
    await page.locator('button[type="submit"]').click();
    await page.getByText(expected, { exact: true }).waitFor();
    assert.equal(await page.getByText(message).count(), 0);
  }
});
