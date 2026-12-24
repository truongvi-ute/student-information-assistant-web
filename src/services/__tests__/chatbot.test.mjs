import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";

const hooks = registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith("@/")) return next(name, context);
    return next(new URL(`../../${name.slice(2)}.ts`, import.meta.url).href, context);
  },
  load(url, context, next) {
    if (!url.endsWith(".ts")) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"), { mode: "transform" });
    return { format: "module", source, shortCircuit: true };
  },
});
const { chatbotService } = await import("../chatbot.service.ts");
const { authStorage } = await import("../../utils/auth-storage.ts");
hooks.deregister();

const question = { question: "Thời hạn đăng ký học phần là khi nào?" };

test("Khách xem lượt còn lại và gửi câu hỏi bằng cookie của phiên Khách", async (t) => {
  const session = { active: true, usedTurns: 2, maxTurns: 3, remainingTurns: 1 };
  const fetch = t.mock.method(globalThis, "fetch", async (_, options) =>
    Response.json(options.method === "GET" ? session : { usedTurns: 3, maxTurns: 3, remainingTurns: 0 }));

  assert.deepEqual(await chatbotService.getGuestSession(), session);
  assert.equal((await chatbotService.askGuestQuestion(question)).remainingTurns, 0);
  assert.equal(fetch.mock.callCount(), 2);
  const [read, send] = fetch.mock.calls.map(call => call.arguments);
  assert.ok(read[0].endsWith("/chat/ai/guest/session"));
  assert.equal(read[1].method, "GET");
  assert.ok(send[0].endsWith("/chat/ai/guest/messages"));
  assert.equal(send[1].method, "POST");
  assert.deepEqual(JSON.parse(send[1].body), question);
  for (const [, options] of [read, send]) {
    assert.equal(options.credentials, "include");
    assert.equal(options.headers.Authorization, undefined);
  }
});

test("Lỗi 401 của API Khách không làm mới hoặc xóa phiên Sinh viên đã lưu", async (t) => {
  t.mock.method(authStorage, "getToken", () => "student");
  const clear = t.mock.method(authStorage, "clearAuth", () => {});
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({}, { status: 401 }));

  await assert.rejects(chatbotService.getGuestSession(), { status: 401 });
  await assert.rejects(chatbotService.askGuestQuestion(question), { status: 401 });
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(clear.mock.callCount(), 0);
});

test("Sinh viên gặp 401 chỉ gửi lại câu hỏi vào đúng hội thoại sau khi làm mới token", async (t) => {
  let token = "old";
  t.mock.method(authStorage, "getToken", () => token);
  t.mock.method(authStorage, "setToken", value => { token = value; });
  const fetch = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/auth/refresh")) return Response.json({ accessToken: "new" });
    if (options.headers.Authorization === "Bearer old") return Response.json({}, { status: 401 });
    return Response.json({ conversationId: "ai-1" });
  });

  assert.equal((await chatbotService.askQuestion("ai-1", question)).conversationId, "ai-1");
  assert.equal(fetch.mock.callCount(), 3);
  const [first, refresh, retry] = fetch.mock.calls.map(call => call.arguments);
  assert.ok(refresh[0].endsWith("/auth/refresh"));
  assert.equal(first[1].headers.Authorization, "Bearer old");
  assert.equal(retry[1].headers.Authorization, "Bearer new");
  for (const [url, options] of [first, retry]) {
    assert.ok(url.endsWith("/chat/ai/conversations/ai-1/messages"));
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), question);
  }
});

test("Sinh viên tải trang đầu và trang tiếp theo của cùng hội thoại AI", async (t) => {
  t.mock.method(authStorage, "getToken", () => "student");
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ messages: [], hasNext: false }));

  await chatbotService.getMessages("ai-1");
  await chatbotService.getMessages("ai-1", 1, 15);
  assert.equal(fetch.mock.callCount(), 2);
  for (const [index, call] of fetch.mock.calls.entries()) {
    const [url, options] = call.arguments;
    const target = new URL(url, "https://example.com");
    assert.ok(target.pathname.endsWith("/chat/ai/conversations/ai-1/messages"));
    assert.equal(options.method, "GET");
    assert.equal(options.headers.Authorization, "Bearer student");
    assert.equal(target.searchParams.get("page"), String(index));
    assert.equal(target.searchParams.get("size"), index === 0 ? "30" : "15");
  }
});

test("Sinh viên tạo, liệt kê và xóa đúng hội thoại AI, chấp nhận phản hồi 204", async (t) => {
  t.mock.method(authStorage, "getToken", () => "student");
  const conversation = { conversationId: "ai-1", title: "Học vụ" };
  const fetch = t.mock.method(globalThis, "fetch", async (_, options) => {
    if (options.method === "POST") return Response.json(conversation, { status: 201 });
    if (options.method === "DELETE") return new Response(null, { status: 204 });
    return Response.json([conversation]);
  });

  const created = await chatbotService.createConversation({ title: conversation.title });
  assert.deepEqual(await chatbotService.getConversations(), [created]);
  await chatbotService.deleteConversation(created.conversationId);
  assert.equal(fetch.mock.callCount(), 3);
  const [create, list, remove] = fetch.mock.calls.map(call => call.arguments);
  for (const [, options] of [create, list, remove]) {
    assert.equal(options.headers.Authorization, "Bearer student");
  }
  assert.ok(create[0].endsWith("/chat/ai/conversations"));
  assert.equal(create[1].method, "POST");
  assert.deepEqual(JSON.parse(create[1].body), { title: conversation.title });
  assert.equal(list[0], create[0]);
  assert.equal(list[1].method, "GET");
  assert.equal(remove[0], create[0] + "/ai-1");
  assert.equal(remove[1].method, "DELETE");
});
