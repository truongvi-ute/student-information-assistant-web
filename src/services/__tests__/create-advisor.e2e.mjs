import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const web = process.env.WEB_URL || "http://localhost:3000";

const advisor = {
  id: "advisor",
  fullName: "Nguyễn Minh Anh",
  email: "advisor@example.com",
  initialPassword: "ExampleOnly12345",
};

async function openForm(t, width, height) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(10000);
  await page.goto(web + "/login");
  await page.locator('input[type="email"]').first().fill("admin.test@example.com");
  await page.locator('input[type="password"]').first().fill(process.env.SEED_TEST_PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(web + "/admin/documents");
  await page.goto(web + "/admin/users");
  const open = page.getByRole("button", { name: "Thêm tư vấn viên" });
  await open.click();
  const dialog = page.getByRole("dialog");
  const submit = dialog.getByRole("button", { name: "Tạo tài khoản" });
  await dialog.locator("select:enabled").waitFor();
  return { page, open, dialog, submit };
}

async function fillForm(dialog) {
  await dialog.getByLabel("Họ và tên").fill(advisor.fullName);
  await dialog.getByLabel("Email").fill(advisor.email);
  await dialog.getByRole("combobox").selectOption({ index: 1 });
}

test("Chỉ gửi một yêu cầu và giữ thông tin bàn giao đến khi Admin đóng hộp thoại", { timeout: 45000 }, async (t) => {
  const { page, open, dialog, submit } = await openForm(t, 375, 812);
  const pending = Promise.withResolvers();
  let submissions = 0;
  await page.route("**/api/admin/users/advisors", (route) => {
    submissions++;
    pending.resolve(route);
  });
  const { initialPassword } = advisor;
  assert.equal(await dialog.locator('input[type="password"]').count(), 0);
  await fillForm(dialog);
  await submit.dblclick();
  const route = await pending.promise;
  assert.equal("initialPassword" in route.request().postDataJSON(), false);
  await page.keyboard.press("Escape");
  assert.ok(await dialog.getByRole("button", { name: "Đang tạo…" }).isDisabled());
  await route.fulfill({ status: 201, json: advisor });
  await dialog.getByText(initialPassword).waitFor();
  assert.equal(submissions, 1);
  assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));

  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await dialog.getByRole("button", { name: "Sao chép thông tin" }).click();
  await dialog.getByRole("alert").filter({ hasText: "thủ công" }).waitFor();
  assert.ok(await dialog.getByText(initialPassword).isVisible());
  const refreshed = page.waitForResponse("**/api/admin/users?*");
  await dialog.getByRole("button", { name: "Hoàn tất" }).click();
  await refreshed;
  await open.click();
  await dialog.getByLabel("Họ và tên").waitFor();
  assert.equal(await page.getByText(initialPassword).count(), 0);
  assert.ok(await page.evaluate((password) =>
    !JSON.stringify([localStorage, sessionStorage, location.href]).includes(password), initialPassword));
});

test("Enter đưa con trỏ về lỗi đầu tiên và không nhảy sang trường khác khi sửa", async (t) => {
  const { dialog } = await openForm(t, 375, 330);
  const phone = dialog.getByLabel("Số điện thoại", { exact: false });
  await phone.fill("0901234567");
  await dialog.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await phone.press("Enter");
  const fullName = dialog.getByLabel("Họ và tên");
  await dialog.locator('input[name="fullName"]:focus').waitFor();
  assert.ok(await fullName.evaluate((el) => el.getBoundingClientRect().top >= 0));
  await fullName.fill(advisor.fullName);
  await dialog.getByText("Vui lòng nhập họ và tên.").waitFor({ state: "detached" });
  assert.ok(await fullName.evaluate((el) => el === document.activeElement));
  assert.ok(await dialog.getByText("Vui lòng nhập email hợp lệ.").isVisible());
});

test("Phản hồi nhanh không làm lần nhấp thứ hai đóng phần bàn giao", async (t) => {
  const { page, dialog, submit } = await openForm(t, 844, 390);
  await page.route("**/api/admin/users/advisors", (route) => route.fulfill({ status: 201, json: advisor }));
  await fillForm(dialog);
  await submit.scrollIntoViewIfNeeded();
  const box = await submit.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.click(x, y);
  await dialog.getByText(advisor.initialPassword).waitFor();
  const finish = dialog.getByRole("button", { name: "Hoàn tất" });
  assert.ok(await finish.isDisabled());
  assert.ok(await dialog.getByRole("button", { name: "Sao chép thông tin" }).isEnabled());
  await page.mouse.click(x, y, { clickCount: 2 });
  assert.ok(await dialog.getByText(advisor.initialPassword).isVisible());
  await finish.click();
  await dialog.waitFor({ state: "detached" });
});

test("Tạo thành công nhưng thiếu thông tin đăng nhập thì cảnh báo và tải lại danh sách", async (t) => {
  const { page, open, dialog, submit } = await openForm(t, 375, 812);
  let submissions = 0;
  const responses = [
    { json: { ...advisor, initialPassword: undefined } },
    { json: { ...advisor, email: "" } },
    { contentType: "application/json", body: "" },
  ];
  await page.route("**/api/admin/users/advisors", (route) =>
    route.fulfill({ status: 201, ...responses[submissions++] }));
  for (let i = 0; i < responses.length; i++) {
    if (i) await open.click();
    await fillForm(dialog);
    const refreshed = page.waitForResponse("**/api/admin/users?*");
    await submit.click();
    await refreshed;
    await dialog.waitFor({ state: "detached" });
    await page.getByRole("alert").filter({ hasText: "thiếu thông tin đăng nhập" }).waitFor();
    assert.equal(submissions, i + 1);
    assert.equal(await page.getByText(advisor.initialPassword).count(), 0);
  }
});
