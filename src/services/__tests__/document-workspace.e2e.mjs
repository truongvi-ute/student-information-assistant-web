import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const baseUrl = process.env.WEB_URL || "http://localhost:3000";
const workspace = baseUrl + "/advisor/documents";
const draft = {
  documentId: "doc-1", title: "Hướng dẫn học vụ", originalFilename: "hoc-vu.pdf",
  description: "Hướng dẫn đăng ký học phần", uploadedByEmail: "advisor.test@example.com",
  lifecycleStatus: "DRAFT", ragStatus: "NOT_INDEXED", allowDownload: true,
  mimeType: "application/pdf", sizeBytes: 1024, createdAt: "2026-09-01T08:00:00Z",
};
const req = {
  id: "req-1", documentId: draft.documentId, documentTitle: draft.title,
  requestType: "ADD", status: "PENDING", createdAt: draft.createdAt,
  documentLifecycleStatus: "DRAFT", documentRagStatus: "NOT_INDEXED",
};

async function openSession(t, width = 1280, role = "advisor") {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 820 } });
  await page.goto(baseUrl + "/login");
  await page.locator('input[type="email"]').first().fill(role + ".test@example.com");
  await page.locator('input[type="password"]').first().fill(process.env.SEED_TEST_PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(baseUrl + (role === "admin" ? "/admin/documents" : "/chat"));
  return page;
}

test("Lỗi tải danh sách không làm nháp biến thành đã xóa, chỉ gửi lại từ lần từ chối mới nhất", async (t) => {
  const page = await openSession(t);
  const old = { ...req, status: "REJECTED", rejectionReason: "Thiếu năm học" };
  const latest = { ...old, id: "req-2", rejectionReason: "Sai học kỳ", createdAt: "2026-09-02T08:00:00Z" };
  await page.route("**/api/document-requests/mine", (r) => r.fulfill({ json: [old, latest] }));
  await page.route("**/api/documents", (r) => r.fulfill({ json: [draft] }));
  await page.route("**/api/documents", (r) => r.fulfill({ status: 503 }), { times: 1 });
  await page.goto(workspace + "?tab=requests");
  await page.getByText(draft.title, { exact: true }).filter({ visible: true }).first().waitFor();
  assert.equal(await page.getByText("Bản nháp đã xóa").count(), 0);

  await page.reload();
  const resend = page.getByRole("button", { name: "Gửi lại", exact: true });
  await resend.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText(latest.rejectionReason, { exact: true }).waitFor();
  assert.equal(await dialog.getByText(old.rejectionReason).count(), 0);
});

test("Phản hồi cũ không làm mất bản nháp mới, thông báo ngừng cho gửi khi đã chờ duyệt", async (t) => {
  const page = await openSession(t);
  const held = Promise.withResolvers();
  let requests = [];
  await page.route("**/api/document-requests/mine", (r) => r.fulfill({ json: requests }));
  await page.route("**/api/documents", (r) => r.request().method() === "POST"
    ? r.fulfill({ status: 201, json: draft })
    : r.fulfill({ json: [draft] }));
  await page.route("**/api/documents", (r) => held.resolve(r), { times: 1 });
  await page.goto(workspace);
  const first = await held.promise;
  await page.getByRole("button", { name: "Tải tài liệu lên" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator('input[type="file"]').setInputFiles({
    name: draft.originalFilename, mimeType: draft.mimeType, buffer: Buffer.from("%PDF-1.4"),
  });
  await dialog.locator("textarea").fill(draft.description);
  await dialog.getByRole("button", { name: "Lưu nháp" }).click();
  const send = page.getByRole("status").getByRole("button", { name: "Gửi duyệt" });
  await send.waitFor();
  const delayed = page.waitForResponse((r) => r.request() === first.request());
  await first.fulfill({ json: [] });
  await (await delayed).finished();
  const row = page.getByRole("row").filter({ hasText: draft.title });
  await row.waitFor();

  requests = [req];
  await page.getByRole("button", { name: "Làm mới danh sách" }).click();
  await row.getByText("Chờ duyệt", { exact: true }).waitFor();
  assert.equal(await send.count(), 0);
});

test("Tải tài liệu chỉ báo thiếu mô tả một lần, kể cả sau khi rời ô nhập", async (t) => {
  const page = await openSession(t);
  await page.goto(workspace);
  await page.getByRole("button", { name: "Tải tài liệu lên" }).click();
  const dialog = page.getByRole("dialog");
  const description = dialog.locator("textarea");
  const save = dialog.getByRole("button", { name: "Lưu nháp" });
  const error = dialog.getByText("Vui lòng nhập mô tả tài liệu.", { exact: true });

  await save.click();
  assert.equal(await error.count(), 1);
  assert.equal(await description.getAttribute("aria-invalid"), "true");
  await description.focus();
  await save.click();
  assert.equal(await error.count(), 1);
  await description.fill(draft.description);
  assert.equal(await error.count(), 0);
});

test("Chặn DOCX kéo thả vượt 50 MB một byte, cho chọn lại PDF đúng giới hạn", async (t) => {
  const page = await openSession(t);
  let uploads = 0;
  await page.route("**/api/documents", (route) => {
    if (route.request().method() === "POST") uploads++;
    return route.fulfill({ json: [] });
  });
  await page.goto(workspace);
  await page.getByRole("button", { name: "Tải tài liệu lên" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("#upload-doc-title").fill(draft.title);
  await dialog.locator("textarea").fill(draft.description);
  const drop = dialog.getByRole("button", { name: /Chọn hoặc kéo thả/ });
  await drop.evaluate((element) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([new Uint8Array(50_000_001)], "hoc-vu.docx"));
    element.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer }));
  });
  const error = dialog.getByRole("alert");
  assert.equal(await error.textContent(), "Dung lượng tệp không được vượt quá 50 MB.");
  await dialog.getByRole("button", { name: "Lưu nháp" }).click();
  assert.equal(await error.textContent(), "Dung lượng tệp không được vượt quá 50 MB.");
  assert.equal(uploads, 0);

  await dialog.locator('input[type="file"]').evaluate((input) => {
    const files = new DataTransfer();
    files.items.add(new File([new Uint8Array(50_000_000)], "hoc-vu.pdf", { type: "application/pdf" }));
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await dialog.getByText("PDF · 50.0 MB", { exact: true }).waitFor();
  assert.equal(await error.count(), 0);
});

for (const [status, json, message] of [
  [400, { message: "Only valid PDF and DOCX files are allowed" }, "Tệp không đúng định dạng PDF hoặc DOCX"],
  [409, { code: "DOCUMENT_DUPLICATE", message: "Duplicate" }, "trùng nội dung"],
  [413, { message: "Document size must not exceed 50 MB." }, "Dung lượng tệp không được vượt quá 50 MB."],
]) {
  test(`Lỗi ${status} tại trường tệp giữ thông tin nháp khi chọn lại tệp`, async (t) => {
    const page = await openSession(t, 375);
    let uploads = 0;
    await page.route("**/api/documents", (route) => {
      if (route.request().method() !== "POST") return route.fulfill({ json: [] });
      uploads++;
      return route.fulfill({ status, json });
    });
    await page.goto(workspace);
    await page.getByRole("button", { name: "Tải tài liệu lên" }).click();
    const dialog = page.getByRole("dialog");
    const input = dialog.locator('input[type="file"]');
    const file = { name: draft.originalFilename, mimeType: draft.mimeType, buffer: Buffer.from("%PDF-1.4") };
    const save = dialog.getByRole("button", { name: "Lưu nháp" });
    await input.setInputFiles(file);
    await dialog.locator("textarea").fill(draft.description);
    await dialog.getByRole("checkbox").uncheck();
    const title = dialog.locator("#upload-doc-title");
    await title.fill("Tên đã nhập");
    await save.click();
    const error = dialog.getByRole("alert").filter({ hasText: message });
    await error.waitFor();
    assert.equal(await input.inputValue(), "");
    assert.equal(await title.inputValue(), "Tên đã nhập");
    assert.equal(await dialog.locator("textarea").inputValue(), draft.description);
    await title.fill("Tên mới");
    await dialog.locator("textarea").fill("Mô tả mới");
    await save.click();
    assert.ok(await error.isVisible());
    assert.equal(uploads, 1);
    await input.setInputFiles(file);
    assert.equal(await error.count(), 0);
    assert.equal(await title.inputValue(), "Tên mới");
    assert.equal(await dialog.locator("textarea").inputValue(), "Mô tả mới");
    assert.equal(await dialog.getByRole("checkbox").isChecked(), false);
  });
}

test("Thư mục trên điện thoại giữ focus khi gõ và khi chuyển bằng Tab", async (t) => {
  const page = await openSession(t, 375);
  await page.route("**/api/documents", (r) => r.fulfill({ json: [draft] }));
  await page.route("**/api/document-requests/mine", (r) => r.fulfill({ json: [] }));
  await page.goto(workspace);
  await page.getByRole("button", { name: /^Thao tác khác cho/ }).click();
  await page.getByRole("button", { name: "Xếp vào thư mục", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: /^Chọn thư mục cho/ });
  await sheet.getByText(/Tạo thư mục mới/).click();
  const field = sheet.getByPlaceholder("Tên thư mục…");
  await field.click();
  await page.keyboard.type("Dao tao", { delay: 80 });
  assert.equal(await field.inputValue(), "Dao tao");
  assert.ok(await field.evaluate((el) => el === document.activeElement));
  await sheet.getByRole("button", { name: "Đóng", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  assert.ok(await sheet.getByRole("button", { name: "Thêm", exact: true }).evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Tab");
  await sheet.locator('button[aria-label="Đóng"]:focus').waitFor();
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });
});

test("Chỉ hiện ô chọn tài liệu sau khi bật Chọn, kể cả khi rê chuột hoặc dùng bàn phím", async (t) => {
  const page = await openSession(t);
  await page.route("**/api/documents", (r) => r.fulfill({ json: [draft] }));
  await page.route("**/api/document-requests/mine", (r) => r.fulfill({ json: [] }));
  await page.goto(workspace);
  const row = page.getByRole("row").filter({ hasText: draft.title });
  await row.hover();
  await row.getByRole("button", { name: draft.title, exact: true }).focus();
  assert.equal(await row.locator('input[type="checkbox"]').count(), 0);
  await page.getByRole("button", { name: "Chọn", exact: true }).click();
  const checkbox = row.getByRole("checkbox");
  await checkbox.focus();
  await page.keyboard.press("Space");
  assert.ok(await checkbox.isChecked());
  await page.keyboard.press("Escape");
  await checkbox.waitFor({ state: "detached" });
});

test("Mở lại kho lấy tài liệu mới, chỉ duyệt PDF sau khi xác nhận và giữ xác nhận khi zoom", async (t) => {
  const page = await openSession(t, 1280, "admin");
  await page.locator('button[aria-label="Làm mới danh sách"]:enabled').waitFor();
  const source = await page.context().browser().newPage();
  await source.setContent("<p style='break-after:page'>Học vụ</p>".repeat(12));
  const pdf = await source.pdf();
  await source.close();

  const document = { ...draft, sizeBytes: 50_000_000 };
  await page.route("**/api/documents", (r) => r.fulfill({ json: [document] }));
  await page.route("**/api/document-requests/pending", (r) => r.fulfill({ json: [req] }));
  await page.route("**/api/document-requests/req-1/file", (r) =>
    r.fulfill({ contentType: "application/pdf", body: pdf }));
  await page.getByRole("link", { name: "Kho tài liệu", exact: true }).click();
  await page.waitForURL(baseUrl + "/admin/documents?tab=requests");
  const review = page.getByRole("button", { name: "Xem xét", exact: true });
  await review.click();

  const dialog = page.getByRole("dialog");
  await dialog.getByText("50.0 MB", { exact: true }).waitFor();
  const confirm = dialog.getByRole("checkbox", { name: /đã kiểm tra nội dung tệp PDF/ });
  const approve = dialog.getByRole("button", { name: "Phê duyệt", exact: true });
  await dialog.locator('input[type="checkbox"]:visible:enabled').waitFor();
  assert.ok(await approve.isDisabled());
  await confirm.check();
  assert.ok(await approve.isEnabled());
  const refreshed = page.waitForResponse("**/api/documents");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await (await refreshed).finished();
  await dialog.locator('input[type="checkbox"]:visible:enabled').waitFor();
  assert.ok(await confirm.isChecked());
  assert.ok(await approve.isEnabled());
  assert.equal(await dialog.locator('[data-page-number="12"] canvas').count(), 0);
  await dialog.getByRole("button", { name: "Phóng to" }).click();
  await dialog.locator('[data-page-number="1"] .sia-pdf-text-layer span').first().waitFor();
  assert.ok(await confirm.isChecked());
  assert.ok(await approve.isEnabled());
  await confirm.uncheck();
  assert.ok(await approve.isDisabled());
  await confirm.check();

  await page.evaluate(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args) {
      if (this.closest('[data-page-number="12"]')) throw new Error("Lỗi hiển thị trang 12");
      return getContext.apply(this, args);
    };
  });
  await dialog.locator('[data-page-number="12"]').scrollIntoViewIfNeeded();
  await dialog.getByText("Không thể hiển thị trang PDF.").waitFor();
  assert.ok(await approve.isDisabled());
  assert.equal(await confirm.isChecked(), false);
  await dialog.getByRole("button", { name: /Thử lại|Tải lại/ }).click();
  await dialog.locator('input[type="checkbox"]:visible:enabled').waitFor();
  assert.equal(await confirm.isChecked(), false);
  await confirm.check();
  await page.keyboard.press("Escape");
  await review.click();
  await dialog.locator('input[type="checkbox"]:visible:enabled').waitFor();
  assert.equal(await confirm.isChecked(), false);
  assert.ok(await approve.isDisabled());
});

test("Tạo thư mục thành công nhưng xếp thất bại thì thử lại ADD đúng thư mục", async (t) => {
  const page = await openSession(t, 375);
  const changes = [];
  await page.route("**/api/documents", (r) => r.fulfill({ json: [draft] }));
  await page.route("**/api/document-requests/mine", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/document-folders", (r) => {
    if (r.request().method() === "GET") return r.fulfill({ json: [] });
    const change = r.request().postDataJSON();
    changes.push(change);
    if (changes.length === 2) return r.fulfill({ status: 503 });
    const documentIds = change.documentIds || [];
    const folder = { id: change.folderId, name: "Học vụ", documentIds };
    return r.fulfill({ json: { folders: [folder], changedDocumentIds: documentIds } });
  });
  await page.goto(workspace);
  await page.getByRole("button", { name: /^Thao tác khác cho/ }).click();
  await page.getByRole("button", { name: "Xếp vào thư mục", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: /^Chọn thư mục cho/ });
  await sheet.getByText(/Tạo thư mục mới/).click();
  await sheet.getByPlaceholder("Tên thư mục…").fill("Học vụ");
  await sheet.getByRole("button", { name: "Thêm", exact: true }).click();
  await sheet.getByRole("alert").waitFor();
  await sheet.getByRole("button", { name: "Thử lại" }).click();
  await sheet.getByRole("checkbox").and(page.locator(":checked")).waitFor();
  assert.deepEqual(changes.map((change) => change.action), ["CREATE", "ADD", "ADD"]);
  assert.equal(changes[1].folderId, changes[0].folderId);
  assert.deepEqual(changes[2], changes[1]);
});

test("Chỉ kiểm tra tài liệu đang xử lý, dừng khi sẵn sàng và giữ lựa chọn", async (t) => {
  const page = await openSession(t);
  await page.clock.install();
  let doc = { ...draft, ragStatus: "PROCESSING" };
  let documents = 0;
  let requests = 0;
  await page.route("**/api/documents", (r) => {
    documents++;
    return r.fulfill({ json: [doc] });
  });
  await page.route("**/api/document-requests/mine", (r) => {
    requests++;
    return r.fulfill({ json: [] });
  });
  await page.goto(workspace);
  const row = page.getByRole("row").filter({ hasText: draft.title });
  await row.getByText("Đang xử lý", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Chọn", exact: true }).click();
  const checkbox = row.getByRole("checkbox");
  await checkbox.focus();
  await page.keyboard.press("Space");
  assert.ok(await checkbox.isChecked());
  const initial = [documents, requests];
  doc = { ...draft, lifecycleStatus: "ACTIVE", ragStatus: "READY" };
  await page.clock.fastForward(5100);
  await row.getByText("Đang sử dụng", { exact: true }).waitFor({ timeout: 3000 });
  assert.ok(await checkbox.isChecked());
  await page.clock.fastForward(5100);
  assert.deepEqual([documents, requests], [initial[0] + 1, initial[1]]);
});

test("Đồng bộ nền chỉ thử lại danh sách lỗi một lần và giữ dữ liệu cũ", async (t) => {
  const page = await openSession(t);
  await page.clock.install();
  let documents = 0;
  let requests = 0;
  await page.route("**/api/documents", (r) => {
    documents++;
    return r.fulfill({ json: [draft] });
  });
  await page.route("**/api/document-requests/mine", (r) => {
    requests++;
    return requests === 1 ? r.fulfill({ json: [req] }) : r.fulfill({ status: 503 });
  });
  await page.goto(workspace);
  const pending = page.getByRole("row").filter({ hasText: draft.title }).getByText("Chờ duyệt", { exact: true });
  await pending.waitFor();
  const failure = page.waitForResponse("**/api/document-requests/mine");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await (await failure).finished();
  await page.clock.fastForward(1500);
  assert.deepEqual([documents, requests], [2, 2]);
  const retry = page.waitForResponse("**/api/document-requests/mine", { timeout: 2000 });
  await page.clock.fastForward(1700);
  await (await retry).finished();
  await page.clock.fastForward(6000);
  assert.deepEqual([documents, requests], [2, 3]);
  assert.ok(await pending.isVisible());
});

test("Sau một phút xử lý, giãn chu kỳ kiểm tra lên 15 giây và dừng khi lỗi RAG", async (t) => {
  const page = await openSession(t);
  await page.clock.install();
  let calls = 0;
  await page.route("**/api/document-requests/mine", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/documents", (r) => {
    calls++;
    return r.fulfill({ json: [{
      ...draft, title: draft.title + " " + calls, ragStatus: calls < 3 ? "PROCESSING" : "FAILED",
    }] });
  });
  await page.goto(workspace);
  const row = page.getByRole("row").filter({ hasText: draft.title });
  await row.getByText("Đang xử lý", { exact: true }).waitFor();
  await page.clock.fastForward(61_000);
  await row.getByText(draft.title + " 2", { exact: true }).waitFor({ timeout: 3000 });
  await page.clock.fastForward(10_000);
  assert.equal(calls, 2);
  await page.clock.fastForward(5200);
  await row.getByText("Lỗi xử lý", { exact: true }).waitFor({ timeout: 3000 });
  await page.clock.fastForward(16_000);
  assert.equal(calls, 3);
});

test("Không ghi đè bản nháp đã đồng bộ từ phiên khác khi đang sửa mô tả", async (t) => {
  const page = await openSession(t);
  let doc = { ...draft, updatedAt: draft.createdAt };
  let writes = 0;
  await page.route("**/api/documents", (r) => r.fulfill({ json: [doc] }));
  await page.route("**/api/document-requests/mine", (r) =>
    r.fulfill({ json: [{ ...req, status: "REJECTED", rejectionReason: "Bổ sung mô tả" }] }));
  await page.route("**/api/documents/doc-1/draft", (r) => {
    writes++;
    return r.fulfill({ status: 204 });
  });
  await page.goto(workspace);
  await page.getByRole("row").getByRole("button", { name: "Sửa bản nháp", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const description = "Thông tin học vụ đang chỉnh sửa";
  await dialog.locator("textarea").fill(description);
  doc = { ...doc, title: "Quy định mới", allowDownload: false, updatedAt: "2026-09-02T08:00:00Z" };
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.getByRole("row").filter({ hasText: doc.title }).waitFor({ timeout: 4000 });
  await dialog.getByRole("button", { name: "Lưu bản nháp" }).click();
  await dialog.getByRole("alert").filter({ hasText: "đã được cập nhật" }).waitFor({ timeout: 2000 });
  assert.equal(writes, 0);
  assert.equal(await dialog.locator("textarea").inputValue(), description);
});

test("Admin nhận yêu cầu phát sinh trước khi WebSocket kết nối lần đầu", async (t) => {
  const page = await openSession(t, 1280, "admin");
  const handshake = Promise.withResolvers();
  const pending = "**/api/document-requests/pending";
  let requests = [];
  await page.route("**/chat-websocket/info*", (r) => handshake.resolve(r), { times: 1 });
  await page.route("**/api/documents", (r) => r.fulfill({ json: [draft] }));
  await page.route(pending, (r) => r.fulfill({ json: requests }));
  const initial = page.waitForResponse(pending, { timeout: 8000 });
  await page.goto(baseUrl + "/admin/documents?tab=requests");
  await (await initial).finished();
  const socket = await handshake.promise;
  requests = [req];
  await socket.continue();
  await page.getByRole("row").filter({ hasText: draft.title }).waitFor({ timeout: 5000 });
});
