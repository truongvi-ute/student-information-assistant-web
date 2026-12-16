import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const baseUrl = process.env.WEB_URL || "http://localhost:3000";
const catalogUrl = baseUrl + "/admin/departments";
const item = { id: "item-1", name: "Kế toán", status: "ACTIVE", updatedAt: "2026-09-01T08:00:00Z" };

function catalogPage(content, number = 0, totalElements = content.length) {
  return { content, page: { number, size: 10, totalElements, totalPages: Math.ceil(totalElements / 10) } };
}

async function openCatalog(t, handle, width = 1280) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 820 } });
  page.setDefaultTimeout(15000);
  await page.goto(baseUrl + "/login");
  await page.locator('input[type="email"]').first().fill("admin.test@example.com");
  await page.locator('input[type="password"]').first().fill(process.env.SEED_TEST_PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(baseUrl + "/admin/documents");
  await page.route("**/api/admin/catalogs/**", (route) => handle(route, new URL(route.request().url())));
  await page.goto(catalogUrl);
  return page;
}

function button(scope, name) {
  return scope.getByRole("button", { name, exact: true });
}

test("Phản hồi tìm ngành về muộn không ghi đè danh sách khóa đào tạo", { timeout: 45000 }, async (t) => {
  const pending = Promise.withResolvers();
  const page = await openCatalog(t, (route, url) => {
    if (url.searchParams.get("keyword") === "Kế toán") {
      pending.resolve(route);
      return;
    }
    const name = url.pathname.endsWith("/COHORT") ? "Khóa 2026" : "Kỹ thuật";
    return route.fulfill({ json: catalogPage([{ ...item, name }]) });
  });
  await button(page, "Kỹ thuật").waitFor();
  await page.getByRole("searchbox").fill("  Kế toán  ");
  const search = await pending.promise;
  await button(page, "Khóa đào tạo").click();
  await button(page, "Khóa 2026").waitFor();
  await search.fulfill({ json: catalogPage([item]) });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  assert.equal(await page.getByRole("searchbox").inputValue(), "");
  assert.equal(await button(page, "Kế toán").count(), 0);
  assert.ok(await button(page, "Khóa 2026").isVisible());
});

test("Tên khóa đào tạo không hợp lệ, bấm gửi lặp và lỗi trùng tên trên điện thoại", { timeout: 45000 }, async (t) => {
  const pending = Promise.withResolvers();
  let posts = 0;
  const page = await openCatalog(t, (route) => {
    if (route.request().method() === "POST") {
      posts++;
      pending.resolve(route);
      return;
    }
    return route.fulfill({ json: catalogPage([]) });
  }, 375);
  await button(page, "Khóa đào tạo").click();
  await button(page, "Thêm khóa đào tạo").click();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("textbox");
  const submit = button(dialog, "Thêm");
  for (const invalid of ["   ", "a".repeat(101)]) {
    await input.fill(invalid);
    await submit.click();
    await dialog.getByRole("alert").waitFor();
  }
  assert.equal(posts, 0);
  await input.fill("Khóa 2026");
  await submit.evaluate((el) => { el.click(); el.click(); });
  const post = await pending.promise;
  assert.deepEqual(post.request().postDataJSON(), { name: "Khóa 2026" });
  assert.ok(await dialog.locator('button[type="submit"]').isDisabled());
  await post.fulfill({ status: 409, json: { message: "Catalog name already exists in this group." } });
  await dialog.getByText(/đã tồn tại/).waitFor();
  assert.equal(posts, 1);
  assert.equal(await input.inputValue(), "Khóa 2026");
});

test("Hủy đổi trạng thái không ghi dữ liệu, xóa mục đang dùng có hướng dẫn xử lý", { timeout: 45000 }, async (t) => {
  const writes = [];
  const page = await openCatalog(t, (route) => {
    const method = route.request().method();
    if (method === "GET") return route.fulfill({ json: catalogPage([item]) });
    writes.push(method);
    return route.fulfill({ status: 409, json: { message: "Catalog item is in use. Deactivate it instead." } });
  });
  const dialog = page.getByRole("dialog");
  await button(page, "Ngừng sử dụng Kế toán").click();
  await button(dialog, "Hủy").click();
  await button(page, "Xóa Kế toán").click();
  await button(dialog, "Xóa").click();
  await dialog.getByRole("alert").filter({ hasText: "Ngừng sử dụng" }).waitFor();
  assert.deepEqual(writes, ["DELETE"]);
  await button(dialog, "Hủy").click();
  assert.ok(await button(page, "Kế toán").isVisible());
});

test("Xóa mục cuối trang hai sẽ quay về trang còn dữ liệu", { timeout: 45000 }, async (t) => {
  let removed = false;
  const page = await openCatalog(t, (route, url) => {
    if (route.request().method() === "DELETE") {
      removed = true;
      return route.fulfill({ status: 204 });
    }
    const number = Number(url.searchParams.get("page"));
    const rows = number === 0 ? [{ ...item, name: "Cơ khí" }] : removed ? [] : [item];
    return route.fulfill({ json: catalogPage(rows, number, removed ? 10 : 11) });
  });
  await button(page, "Trang sau").click();
  await button(page, "Xóa Kế toán").click();
  await button(page.getByRole("dialog"), "Xóa").click();
  await page.getByText("Trang 1/1").waitFor();
  assert.ok(await button(page, "Cơ khí").isVisible());
  assert.ok(await button(page, "Trang sau").isDisabled());
});
