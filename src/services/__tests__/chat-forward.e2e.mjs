import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const baseUrl = process.env.WEB_URL || "http://localhost:3000";

test("Chuyển tiếp hiển thị lỗi trên màn hình hẹp, giữ đúng người nhận và kiểm tra ghi chú", { timeout: 45000 }, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(baseUrl + "/login");
  await page.locator('input[type="email"]').first().fill("student.test@example.com");
  await page.locator('input[type="password"]').first().fill(process.env.SEED_TEST_PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((url) => url.pathname !== "/login");

  const departments = [{ id: "a", name: "Phòng Đào tạo" }, { id: "b", name: "Phòng Học vụ" }];
  const advisors = [
    { accountId: "an", role: "ADVISOR", fullName: "Lê An", departmentId: "a" },
    { accountId: "binh", role: "ADVISOR", fullName: "Trần Bình", departmentId: "b" },
  ];
  await page.route("**/api/chat/departments", (route) => route.fulfill({ json: departments }));
  await page.route("**/api/chat/contacts", (route) => route.fulfill({ json: advisors }));
  await page.route("**/api/chat/ai/conversations", (route) => route.fulfill({
    json: route.request().method() === "GET" ? [] : { conversationId: "demo", title: "Học vụ" },
  }));
  await page.route("**/api/chat/ai/conversations/demo/messages", (route) => route.fulfill({
    json: {
      conversationId: "demo",
      studentMessage: { messageId: "q", senderType: "STUDENT", content: "Xem lịch ở đâu?" },
      aiMessage: { messageId: "a", senderType: "AI", content: "Xem tại cổng đào tạo. ".repeat(25), replyToMessageId: "q" },
    },
  }));
  const forwards = [];
  await page.route("**/api/chat/forwards", (route) => {
    forwards.push(route.request().postDataJSON());
    return route.fulfill({
      status: 409, json: { message: "Advisor department is no longer active." },
    });
  });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(baseUrl + "/chatbot");
  const input = page.locator("textarea:visible").first();
  await input.fill("Xem lịch ở đâu?");
  await input.press("Enter");
  await page.getByRole("button", { name: "Chuyển tiếp tới tư vấn viên" }).click();

  const dialog = page.getByRole("dialog", { name: "Chuyển tiếp hỏi đáp" });
  const advisor = dialog.getByRole("button", { name: /Lê An/ });
  const department = dialog.getByLabel("Lọc theo phòng ban");
  const search = dialog.getByPlaceholder("Tìm tư vấn viên");
  const send = dialog.getByRole("button", { name: "Chuyển tiếp", exact: true });
  const note = dialog.locator("textarea");
  await dialog.getByText("Nội dung đính kèm").click();
  await send.click();
  const error = dialog.getByText("Vui lòng chọn tư vấn viên.");
  await error.waitFor();
  await dialog.locator('input[aria-label="Tìm tư vấn viên"]:focus').waitFor();
  assert.ok(await error.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return document.elementFromPoint(rect.x + 5, rect.y + 5) === element;
  }));
  await advisor.click();
  await note.fill("a".repeat(501));
  await dialog.getByText(/không được vượt quá 500 ký tự/).waitFor();
  assert.equal((await note.inputValue()).length, 501);
  assert.ok(await send.isDisabled());
  assert.equal(forwards.length, 0);
  await note.fill("Nhờ thầy cô tư vấn thêm.");
  await department.selectOption("a");
  assert.ok(await send.isEnabled());
  await department.selectOption("b");
  assert.ok(await send.isDisabled());
  await department.selectOption("ALL");
  assert.equal(await advisor.getAttribute("aria-pressed"), "false");

  await advisor.click();
  await search.fill("an");
  assert.ok(await send.isEnabled());
  await search.fill("Không có kết quả");
  assert.ok(await send.isDisabled());
  await search.clear();
  assert.equal(await advisor.getAttribute("aria-pressed"), "false");
  assert.equal(await dialog.locator("textarea").inputValue(), "Nhờ thầy cô tư vấn thêm.");
  await dialog.getByRole("button", { name: /Trần Bình/ }).click();
  await note.fill("b".repeat(500));
  const request = page.waitForRequest("**/api/chat/forwards");
  await send.click();
  assert.equal((await request).postDataJSON().advisorId, "binh");
  assert.equal(forwards.length, 1);
  assert.equal(forwards[0].note, "b".repeat(500));
  await dialog.getByRole("alert").filter({ hasText: "Phòng ban đã ngừng hoạt động" }).waitFor();
  assert.ok(await send.isDisabled());
});
