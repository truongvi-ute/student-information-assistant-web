import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const baseUrl = process.env.WEB_URL || "http://localhost:3000";
const input = (page) => page.getByLabel("Câu hỏi cho Chatbot");

async function loginStudent(page) {
  await page.goto(baseUrl + "/login");
  await page.locator('input[type="email"]').first().fill("student.test@example.com");
  await page.locator('input[type="password"]').first().fill(process.env.SEED_TEST_PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

async function ask(page, question) {
  await input(page).fill(question);
  await input(page).press("Enter");
}

test("Khách giữ câu hỏi khi lỗi, đồng bộ hai tab và tách lịch sử khi hết phiên", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await context.newPage();
  const mobile = await context.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  let usedTurns = 0;
  let fail = true;
  const session = () => ({ active: usedTurns > 0, usedTurns, maxTurns: 3, remainingTurns: 3 - usedTurns });
  await context.route("**/api/chat/ai/guest/session", (route) => route.fulfill({ json: session() }));
  await context.route("**/api/chat/ai/guest/messages", (route) => {
    if (fail) return route.fulfill({ status: 502, json: { message: "Failed to communicate with AI service" } });
    usedTurns++;
    return route.fulfill({ json: {
      ...session(),
      studentMessage: { messageId: "q" + usedTurns, senderType: "STUDENT", content: route.request().postDataJSON().question },
      aiMessage: { messageId: "a" + usedTurns, senderType: "AI", content: "Kết quả " + usedTurns },
    } });
  });
  await page.clock.install();
  await page.goto(baseUrl + "/chatbot");
  await ask(page, "Lịch đăng ký học phần");
  await page.getByText("Chatbot chưa thể trả lời. Vui lòng thử lại.").waitFor();
  assert.equal(await input(page).inputValue(), "Lịch đăng ký học phần");
  await page.getByText(/Còn 3\/3/).waitFor();
  fail = false;
  await ask(page, "Câu hỏi phiên cũ");
  await page.getByText(/Còn 2\/3/).waitFor();
  await page.reload();
  await page.getByText("Câu hỏi phiên cũ", { exact: true }).waitFor();
  await mobile.goto(baseUrl + "/chatbot");
  await ask(mobile, "Tra cứu lịch thi");
  await page.getByText(/Còn 1\/3/).waitFor();
  await mobile.route("**/api/chat/ai/guest/messages", (route) => route.fulfill({ status: 409, json: {} }));
  await ask(mobile, "Xin xác nhận sinh viên");
  await mobile.getByText(/đang xử lý câu hỏi khác/).waitFor();
  await ask(page, "Tra cứu học phí");
  for (const tab of [page, mobile]) {
    await tab.getByText(/Bạn đã dùng hết 3 lượt hỏi miễn phí/).waitFor();
    assert.ok(await input(tab).isDisabled());
    assert.equal(await tab.getByText(/đang xử lý câu hỏi khác/).count(), 0);
  }
  usedTurns = 0;
  await page.clock.fastForward(20 * 60 * 1000 + 1000);
  await page.getByText(/Còn 3\/3/).waitFor();
  await ask(page, "Câu hỏi phiên mới");
  await mobile.getByText(/Còn 2\/3/).waitFor();
  assert.equal(await mobile.getByText("Tra cứu lịch thi", { exact: true }).count(), 0);
  await page.reload();
  await page.getByText("Câu hỏi phiên mới", { exact: true }).waitFor();
  assert.equal(await page.getByText("Câu hỏi phiên cũ", { exact: true }).count(), 0);
});

test("Tải lại danh sách giữ bản nháp lỗi lượt đầu, chỉ xóa khi xác nhận và API thành công", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await loginStudent(page);

  let listFails = true;
  let creates = 0;
  let deletes = 0;
  let fail = true;
  await page.route("**/api/chat/ai/conversations", (route) => {
    if (route.request().method() === "GET") {
      if (listFails) return route.fulfill({ status: 503, json: { message: "Failed to load conversations." } });
      return route.fulfill({ json: [] });
    }
    creates++;
    return route.fulfill({ json: { conversationId: "demo", title: "Cuộc trò chuyện mới" } });
  });
  await page.route("**/api/chat/ai/conversations/demo/messages", (route) => {
    if (fail) return route.fulfill({ status: 502, json: { message: "Failed to communicate with AI service" } });
    return route.fulfill({ json: {
      title: "Đăng ký học phần",
      studentMessage: { messageId: "q", senderType: "STUDENT", content: route.request().postDataJSON().question },
      aiMessage: { messageId: "a", senderType: "AI", content: "Cổng đào tạo", replyToMessageId: "q" },
    } });
  });
  await page.route("**/api/chat/ai/conversations/demo", (route) => {
    assert.equal(route.request().method(), "DELETE");
    return route.fulfill({ status: ++deletes === 1 ? 500 : 204 });
  });
  await page.goto(baseUrl + "/chatbot");
  await page.getByRole("button", { name: "Hội thoại mới" }).first().click();
  assert.equal(creates, 0);
  await ask(page, "Đăng ký ở đâu?");
  await page.getByText("Chatbot chưa thể trả lời. Vui lòng thử lại.").waitFor();
  assert.equal(await input(page).inputValue(), "Đăng ký ở đâu?");
  listFails = false;
  await page.getByRole("button", { name: "Thử lại" }).first().click();
  await page.getByText("Chưa có hội thoại AI.").first().waitFor();
  assert.equal(await input(page).inputValue(), "Đăng ký ở đâu?");
  await input(page).fill("Đăng ký học phần ở đâu?");
  assert.equal(await input(page).inputValue(), "Đăng ký học phần ở đâu?");
  fail = false;
  await input(page).press("Enter");
  await page.getByText("Cổng đào tạo", { exact: true }).waitFor();
  await page.getByText("Đăng ký học phần ở đâu?", { exact: true }).waitFor();
  assert.equal(creates, 1);
  const remove = page.getByRole("button", { name: "Xóa hội thoại Đăng ký học phần" }).first();
  const dialog = page.getByRole("dialog", { name: "Xóa hội thoại AI" });
  await remove.click();
  await dialog.getByText("Hủy").click();
  await remove.click();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(deletes, 0);
  await remove.click();
  await dialog.getByRole("button", { name: "Xóa hội thoại" }).click();
  await dialog.getByRole("alert").waitFor();
  assert.equal(await page.getByText("Cổng đào tạo", { exact: true }).count(), 1);
  await dialog.getByRole("button", { name: "Thử lại" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(deletes, 2);
  assert.equal(await remove.count(), 0);
  assert.equal(await page.getByText("Cổng đào tạo", { exact: true }).count(), 0);
});

test("Chuyển hội thoại khi lượt đầu thất bại vẫn giữ câu hỏi để gửi lại", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await loginStudent(page);

  let creates = 0;
  await page.route("**/api/chat/ai/conversations", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ json: [{ conversationId: "old", title: "Lịch thi" }] });
    }
    creates++;
    return route.fulfill({ json: { conversationId: "new", title: "Cuộc trò chuyện mới" } });
  });
  await page.route("**/api/chat/ai/conversations/old/messages?*", (route) => route.fulfill({
    json: { messages: [{ messageId: "old-answer", senderType: "AI", content: "Thi vào tháng 6" }], hasNext: false },
  }));
  await page.route("**/api/chat/ai/conversations/new/messages", async (route) => {
    await page.getByText("Thi vào tháng 6").waitFor();
    await route.fulfill({ status: 502, json: { message: "Failed to communicate with AI service" } });
  }, { times: 1 });
  await page.goto(baseUrl + "/chatbot");
  const request = page.waitForRequest("**/api/chat/ai/conversations/new/messages");
  await ask(page, "Có được học vượt không?");
  await request;
  await page.getByRole("button", { name: "Lịch thi", exact: true }).first().click();
  await page.getByText("Thi vào tháng 6").waitFor();
  const newChat = page.getByRole("button", { name: "Hội thoại mới" }).first();
  await input(page).fill("Bản nháp lịch thi");
  assert.equal(await page.getByText("Chatbot chưa thể trả lời. Vui lòng thử lại.").count(), 0);
  await newChat.click();
  await page.getByText("Chatbot chưa thể trả lời. Vui lòng thử lại.").waitFor();
  assert.equal(await input(page).inputValue(), "Có được học vượt không?");
  await page.route("**/api/chat/ai/conversations/new/messages", (route) => route.fulfill({
    json: {
      title: "Học vượt",
      studentMessage: { messageId: "q", senderType: "STUDENT", content: route.request().postDataJSON().question },
      aiMessage: { messageId: "a", senderType: "AI", content: "Xem quy chế học vụ", replyToMessageId: "q" },
    },
  }));
  await input(page).press("Enter");
  await page.getByText("Xem quy chế học vụ", { exact: true }).waitFor();
  assert.equal(creates, 1);
  await page.getByRole("button", { name: "Lịch thi", exact: true }).first().click();
  assert.equal(await input(page).inputValue(), "Bản nháp lịch thi");
});

test("Chờ tải lịch sử trước khi gửi và giữ nguyên câu hỏi đang nhập", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await loginStudent(page);

  const history = Promise.withResolvers();
  let sends = 0;
  await page.route("**/api/chat/ai/conversations", (route) => route.fulfill({
    json: [{ conversationId: "old", title: "Lịch thi" }],
  }));
  await page.route("**/api/chat/ai/conversations/old/messages?*", async (route) => {
    await history.promise;
    await route.fulfill({ json: {
      messages: [{ messageId: "old-answer", senderType: "AI", content: "Thi vào tháng 6" }],
      hasNext: false,
    } });
  });
  await page.route("**/api/chat/ai/conversations/old/messages", (route) => {
    sends++;
    return route.fulfill({ json: {
      title: "Lịch thi",
      studentMessage: { messageId: "q", senderType: "STUDENT", content: route.request().postDataJSON().question },
      aiMessage: { messageId: "a", senderType: "AI", content: "Xem tại cổng đào tạo", replyToMessageId: "q" },
    } });
  });
  await page.goto(baseUrl + "/chatbot");
  const loading = page.waitForRequest("**/api/chat/ai/conversations/old/messages?*");
  await page.getByRole("button", { name: "Lịch thi", exact: true }).first().click();
  await loading;
  const send = page.getByRole("button", { name: "Gửi câu hỏi", exact: true });
  try {
    await ask(page, "Xem lịch thi ở đâu?");
    assert.equal(await send.isDisabled(), true);
    assert.equal(await input(page).inputValue(), "Xem lịch thi ở đâu?");
    assert.equal(sends, 0);
  } finally {
    history.resolve();
  }
  const previous = page.getByText("Thi vào tháng 6", { exact: true });
  await previous.waitFor();
  assert.equal(await input(page).inputValue(), "Xem lịch thi ở đâu?");
  await send.click();
  await page.getByText("Xem tại cổng đào tạo", { exact: true }).waitFor();
  assert.equal(await previous.count(), 1);
  assert.equal(sends, 1);
});
