import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const baseUrl = process.env.WEB_URL || "http://localhost:3000";

test("Chuyển tiếp chỉ giữ người nhận còn hiển thị khi lọc phòng ban hoặc tìm theo tên", { timeout: 45000 }, async (t) => {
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
      aiMessage: { messageId: "a", senderType: "AI", content: "Xem tại cổng đào tạo.", replyToMessageId: "q" },
    },
  }));
  await page.route("**/api/chat/forwards", (route) => route.fulfill({
    status: 409, json: { message: "Advisor department is no longer active." },
  }));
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
  await dialog.locator("textarea").fill("Nhờ thầy cô tư vấn thêm.");
  await advisor.click();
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
  const request = page.waitForRequest("**/api/chat/forwards");
  await send.click();
  assert.equal((await request).postDataJSON().advisorId, "binh");
  await dialog.getByRole("alert").filter({ hasText: "Phòng ban đã ngừng hoạt động" }).waitFor();
  assert.ok(await send.isDisabled());
});
