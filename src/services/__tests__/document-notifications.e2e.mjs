import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

// Chạy riêng bằng Node với Playwright và tài khoản dev có yêu cầu ADD chờ duyệt.
const { chromium } = createRequire(import.meta.url)("playwright");
const baseUrl = process.env.WEB_URL || "http://localhost:3000";
const bell = 'button[aria-label^="Thông báo tài liệu"]';

async function login(page, role) {
  await page.goto(baseUrl + "/login");
  await page.locator('input[type="email"]').first().fill(role + ".test@example.com");
  await page.locator('input[type="password"]').first().fill(process.env.SEED_TEST_PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(baseUrl + (role === "admin" ? "/admin/documents" : "/chat"));
  await page.locator(bell).waitFor();
}

test("Đăng xuất và chuyển tài khoản ở tab khác đóng hộp thông báo cũ", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext();
  const first = await context.newPage();
  await login(first, "admin");
  await first.locator(bell).click();
  await first.locator("#document-notifications").waitFor();

  const second = await context.newPage();
  await second.goto(baseUrl + "/admin");
  await second.getByRole("button", { name: "Menu tài khoản" }).click();
  await second.getByRole("button", { name: "Đăng xuất" }).click();
  await first.locator(bell).waitFor({ state: "detached" });
  await login(second, "advisor");
  await first.waitForURL(baseUrl + "/chat");
  await first.locator(bell).waitFor();
  assert.equal(await first.locator("#document-notifications").count(), 0);
});

for (const role of ["admin", "advisor"]) {
  test(role + " mở đúng yêu cầu khi thử lại và tôn trọng lựa chọn đổi tab", async (t) => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const admin = role === "admin";
    const page = await browser.newPage({ viewport: { width: admin ? 1280 : 375, height: 820 } });
    const url = baseUrl + "/" + role + "/documents";
    const api = "/api/document-requests/" + (admin ? "pending" : "mine");
    const response = page.waitForResponse((r) => r.url().endsWith(api) && r.ok());
    await login(page, role);
    if (!admin) await page.goto(url);
    await page.locator(bell).waitFor();
    const request = (await (await response).json()).find((item) => item.requestType === "ADD");
    assert.ok(request, "Cần có yêu cầu ADD trong danh sách thử nghiệm");
    const target = admin
      ? page.getByRole("dialog").filter({ hasText: request.documentTitle })
      : page.locator(`[id$="-${request.id}"]:visible`);
    const link = url + "?tab=requests&requestId=" + request.id;
    await page.route("**" + api, (route) => route.fulfill({ status: 503 }), { times: 1 });
    await page.goto(link);
    await page.getByRole("button", { name: "Thử lại", exact: true }).click();
    await target.waitFor();

    const held = Promise.withResolvers();
    await page.route("**" + api, (route) => held.resolve(route), { times: 1 });
    await page.goto(link);
    const route = await held.promise;
    await page.getByRole("button", { name: /^Tài liệu \(/ }).click();
    await page.waitForURL((current) => !current.searchParams.has("requestId"));
    const loaded = page.waitForResponse((r) => r.url().endsWith(api) && r.ok());
    await route.continue();
    await (await loaded).finished();
    await page.getByRole("button", { name: admin ? /^Chờ xét duyệt/ : /^Yêu cầu đã gửi/ }).waitFor();
    assert.equal(await target.count(), 0);
    assert.notEqual(new URL(page.url()).searchParams.get("tab"), "requests");
  });
}

test("Kho tài liệu trên sidebar ưu tiên yêu cầu chờ duyệt và giữ lựa chọn thủ công", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await login(page, "admin");
  const url = baseUrl + "/admin/documents";
  const link = page.getByRole("link", { name: "Kho tài liệu", exact: true });
  const documents = page.getByRole("button", { name: /^Tài liệu \(/ });
  const pending = "**/api/document-requests/pending";

  await page.goto(baseUrl + "/admin/users");
  await link.click();
  await page.waitForURL(url + "?tab=requests");
  await documents.click();
  await page.waitForURL(url + "?tab=repository");
  await link.click();
  await page.waitForURL(url + "?tab=requests");

  const held = Promise.withResolvers();
  let firstRequest = true;
  await page.route(pending, (route) => {
    if (!firstRequest) return held.resolve(route);
    firstRequest = false;
    return route.fulfill({ json: [] });
  }, { times: 2 });
  await link.click();
  await page.waitForURL(url + "?tab=repository");

  await link.click();
  const late = await held.promise;
  await documents.click();
  await page.waitForURL(url + "?tab=repository");
  const response = page.waitForResponse((r) => r.request() === late.request());
  await late.continue();
  const requests = await (await response).json();
  assert.ok(requests.length > 0, "Cần có yêu cầu chờ duyệt trong phản hồi đến muộn");
  await page.locator('button[aria-label="Làm mới danh sách"]:enabled').waitFor();
  assert.equal(page.url(), url + "?tab=repository");
});
