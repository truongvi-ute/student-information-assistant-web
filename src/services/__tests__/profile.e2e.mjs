import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const web = process.env.WEB_URL || "http://localhost:3000";
const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api";
const major = { id: "major-1", name: "Kế toán", status: "ACTIVE" };

async function openProfile(t) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 570 } });
  page.setDefaultTimeout(10000);
  const login = await page.request.post(api + "/auth/login", {
    headers: { Origin: web },
    data: { email: "student.test@example.com", password: process.env.SEED_TEST_PASSWORD },
  });
  assert.equal(login.status(), 200);
  const { accessToken } = await login.json();
  await page.addInitScript((token) => localStorage.setItem("hcmute_auth_token", token), accessToken);
  const response = await page.request.get(api + "/users/me", { headers: { Authorization: "Bearer " + accessToken } });
  const profile = await response.json();
  profile.studentProfile.major = major;
  const options = { majors: [major], educationSystems: [], cohorts: [] };
  await page.route("**/api/users/me", (route) => route.fulfill({ json: profile }));
  await page.route("**/api/users/me/academic-options", (route) => route.fulfill({ json: options }));
  await page.goto(web + "/profile");
  await page.locator("#majorId:enabled").waitFor();
  return { page, profile, options, save: page.getByRole("button", { name: "Lưu thay đổi" }) };
}

test("Lưu hồ sơ cập nhật tên ngành và không cho chọn lại ngành đã ngừng sử dụng", async (t) => {
  const { page, profile, options, save } = await openProfile(t);
  const renamed = { ...major, name: "Kế toán doanh nghiệp" };
  profile.studentProfile.major = renamed;
  options.majors = [renamed];
  await page.locator("#fullName").fill("Nguyễn An");
  await save.click();
  await page.locator("#majorId:enabled option:checked", { hasText: renamed.name }).waitFor({ state: "attached" });
  profile.studentProfile.major = { ...renamed, status: "INACTIVE" };
  options.majors = [];
  await page.locator("#fullName").fill("Trần Minh");
  await save.click();
  await page.locator("#majorId:enabled option:checked:disabled").waitFor({ state: "attached" });
  await page.locator("#majorId").selectOption("");
  assert.equal(await page.locator('#majorId option[value="major-1"]').count(), 0);
});

test("Trên màn hình thấp, lỗi họ tên được đưa vào vùng nhìn thấy", async (t) => {
  const { page, save } = await openProfile(t);
  await page.locator("#fullName").fill("   ");
  await save.click();
  await page.locator("#fullName:focus").waitFor();
  assert.ok(await page.locator("#name-error").evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return rect.top >= document.querySelector("header").getBoundingClientRect().bottom && rect.bottom <= innerHeight;
  }));
});

test("Mất phản hồi lưu hồ sơ, tải lại dữ liệu từ máy chủ mà không gửi PATCH lần hai", async (t) => {
  const { page, profile, save } = await openProfile(t);
  let writes = 0;
  await page.route("**/api/users/me", (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    writes++;
    profile.fullName = "Trần An";
    return route.abort("connectionreset");
  });
  await page.locator("#fullName").fill(" Trần An ");
  await save.click();
  await page.getByText(/Chưa xác nhận được kết quả lưu/).waitFor();
  await page.route("**/api/users/me", (route) => route.abort("connectionreset"), { times: 1 });
  await page.getByRole("button", { name: "Tải lại hồ sơ" }).click();
  await page.getByText(/Chưa tải được hồ sơ/).waitFor();
  assert.equal(await page.locator("#fullName").inputValue(), " Trần An ");
  await page.getByRole("button", { name: "Tải lại hồ sơ" }).click();
  await page.waitForFunction(() => document.querySelector("#fullName")?.value === "Trần An");
  assert.equal(writes, 1);
  assert.ok(await save.isDisabled());
});

test("Thử tải lại ảnh sau lỗi đọc ảnh vẫn giữ nội dung đang chỉnh sửa", async (t) => {
  const { page } = await openProfile(t);
  await page.route("**/api/users/*/avatar", (route) => route.fulfill({ status: 503 }));
  await page.reload();
  const retry = page.getByRole("button", { name: "Thử lại" });
  await retry.waitFor();
  await page.locator("#fullName").fill("Đang chỉnh sửa");
  await page.route("**/api/users/*/avatar", (route) => route.fulfill({
    contentType: "image/png",
    body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64"),
  }));
  await retry.click();
  await page.getByRole("button", { name: "Xóa ảnh" }).waitFor();
  assert.equal(await page.locator("#fullName").inputValue(), "Đang chỉnh sửa");
  assert.equal(await retry.count(), 0);
});
