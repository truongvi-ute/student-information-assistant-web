import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import test from "node:test";

// Node không tự phân giải alias @/ của Next.js.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith("@/")) return next(name, context);
    const url = new URL(`../../${name.slice(2)}.ts`, import.meta.url);
    return { url: url.href, shortCircuit: true };
  },
  load(url, context, next) {
    if (!url.endsWith(".ts")) return next(url, context);
    const code = readFileSync(new URL(url), "utf8");
    const source = stripTypeScriptTypes(code, { mode: "transform" });
    return { format: "module", source, shortCircuit: true };
  },
});
const { Client } = await import("@stomp/stompjs");
const { authStorage } = await import("../../utils/auth-storage.ts");
const { ChatSocketService } = await import("../chat-socket.service.ts");
const { notificationService } = await import("../notification.service.ts");
const { chatService } = await import("../chat.service.ts");
const { maxIsoTimestamp } = await import("../../utils/client-message-id.ts");
hooks.deregister();

const notifications = "/user/queue/notifications";
const chat = ["messages", "read-receipts", "message-changes", "conversation-cleared", "errors"]
  .map((name) => `/user/queue/${name}`);

for (const [role, queues] of [
  ["ADMIN", [notifications]],
  ["ADVISOR", [notifications, ...chat]],
  ["STUDENT", chat],
]) {
  test(`${role} chỉ nhận đúng kênh được phép, kể cả sau khi kết nối lại`, (t) => {
    const subscriptions = new Set();
    t.mock.method(authStorage, "getToken", () => "test");
    t.mock.method(Client.prototype, "activate", function () { this.onConnect(); });
    t.mock.method(Client.prototype, "subscribe", (destination, callback) => {
      const sub = { destination, callback, unsubscribe: () => subscriptions.delete(sub) };
      subscriptions.add(sub);
      return sub;
    });
    const socket = new ChatSocketService(role);
    const onNotification = t.mock.fn();
    const handlers = { onConnectionChange() {}, onNotification };
    socket.connect(handlers);
    socket.reconnect(handlers);
    assert.deepEqual([...subscriptions].map((sub) => sub.destination).sort(), [...queues].sort());
    for (const sub of subscriptions) {
      if (sub.destination === notifications) sub.callback();
    }
    assert.equal(onNotification.mock.callCount(), role === "STUDENT" ? 0 : 1);
    socket.disconnect();
    assert.equal(subscriptions.size, 0);
  });
}

test("Đánh dấu đã đọc dùng mã thông báo, không gửi mã người nhận", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  await notificationService.markAsRead("item-1");
  await notificationService.markAllAsRead();
  const paths = request.mock.calls.map(({ arguments: [url, options] }) => {
    assert.equal(options.method, "PATCH");
    assert.equal(options.body, undefined);
    return new URL(url).pathname;
  });
  assert.deepEqual(paths, ["/api/notifications/item-1/read", "/api/notifications/read-all"]);
});

test("Đồng bộ khi đổi tài khoản hoặc đăng xuất ở tab khác, bỏ qua refresh cùng tài khoản", (t) => {
  const storage = {};
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });

  const event = { storageArea: storage, key: "hcmute_auth_token" };
  let accountId = "admin";
  t.mock.method(authStorage, "getAccountId", () => accountId);
  assert.equal(authStorage.isSessionChange(event, "admin"), false);
  accountId = "advisor";
  assert.equal(authStorage.isSessionChange(event, "admin"), true);
  assert.equal(authStorage.isSessionChange({ ...event, key: "hcmute_user_profile" }, "admin"), false);
  assert.equal(authStorage.isSessionChange(event, undefined), true);
  accountId = null;
  assert.equal(authStorage.isSessionChange(event, "advisor"), true);
  assert.equal(authStorage.isSessionChange({ ...event, key: null }, "advisor"), true);
});

function mockSocket(t, role = "STUDENT") {
  const clients = [];
  const callbacks = new Map();
  t.mock.method(authStorage, "getToken", () => "test");
  t.mock.method(Client.prototype, "activate", function () { clients.push(this); });
  t.mock.method(Client.prototype, "deactivate", async () => {});
  t.mock.method(Client.prototype, "subscribe", (queue, callback) => {
    callbacks.set(queue, callback);
    return { unsubscribe: () => callbacks.delete(queue) };
  });
  const socket = new ChatSocketService(role);
  const handlers = { onConnectionChange: t.mock.fn(), onError: t.mock.fn() };
  t.after(() => socket.disconnect());
  return { clients, callbacks, socket, handlers };
}

test("Chỉ gửi tin khi đã kết nối và giữ nguyên mã tin nhắn", (t) => {
  const publish = t.mock.method(Client.prototype, "publish", () => {});
  const message = { recipientId: "advisor", message: "Học phí", clientMessageId: "m1" };
  const { socket, clients, handlers } = mockSocket(t);
  socket.connect(handlers);
  assert.equal(socket.send(message), false);
  Object.defineProperty(clients[0], "connected", { value: true });
  assert.equal(socket.send(message), true);
  assert.deepEqual(publish.mock.calls[0].arguments[0], {
    destination: "/app/sendMessage", body: JSON.stringify(message),
  });
  socket.disconnect();
  assert.equal(socket.send(message), false);
  assert.equal(publish.mock.callCount(), 1);
});

test("Admin kết nối nhận thông báo nhưng không thể gửi tin tư vấn", (t) => {
  const { socket, clients, handlers } = mockSocket(t, "ADMIN");
  socket.connect(handlers);
  Object.defineProperty(clients[0], "connected", { value: true });
  assert.equal(socket.send({ recipientId: "sv", message: "test", clientMessageId: "m2" }), false);
});

test("Phân luồng sự kiện tư vấn và báo lỗi khi nhận JSON hỏng", (t) => {
  const { socket, clients, callbacks, handlers } = mockSocket(t);
  const events = {
    messages: "onMessage",
    "read-receipts": "onReadReceipt",
    "message-changes": "onMessageChange",
    "conversation-cleared": "onConversationCleared",
    errors: "onServerError",
  };
  for (const name of Object.values(events)) handlers[name] = t.mock.fn();
  socket.connect(handlers);
  clients[0].onConnect();
  for (const [queue, name] of Object.entries(events)) {
    const receive = callbacks.get("/user/queue/" + queue);
    receive({ body: "{" });
    receive({ body: JSON.stringify({ conversationId: queue }) });
    assert.equal(handlers[name].mock.callCount(), 1);
    assert.deepEqual(handlers[name].mock.calls[0].arguments[0], queue === "errors"
      ? { conversationId: queue, message: "Không thể gửi tin nhắn. Vui lòng thử lại." }
      : { conversationId: queue });
  }
  assert.equal(handlers.onError.mock.callCount(), 5);
});

test("Kết nối cũ đóng muộn không làm mất trạng thái của kết nối mới", (t) => {
  const { socket, clients, handlers } = mockSocket(t);
  socket.connect(handlers);
  clients[0].onConnect();
  socket.reconnect(handlers);
  clients[1].onConnect();
  clients[0].onWebSocketClose();
  clients[0].onWebSocketError();
  assert.equal(handlers.onConnectionChange.mock.callCount(), 2);
  clients[1].onWebSocketClose();
  assert.deepEqual(handlers.onConnectionChange.mock.calls.map((call) => call.arguments), [
    [true, { isReconnect: false }],
    [true, { isReconnect: true }],
    [false, { isReconnect: true }],
  ]);
});

test("Đọc lại token trước khi kết nối và dừng nếu phiên đã mất", (t) => {
  const { socket, clients, handlers } = mockSocket(t);
  socket.connect(handlers);
  const client = clients[0];
  authStorage.getToken.mock.mockImplementation(() => "renewed");
  client.beforeConnect(client);
  assert.equal(client.connectHeaders.Authorization, "Bearer renewed");
  authStorage.getToken.mock.mockImplementation(() => null);
  client.beforeConnect(client);
  assert.equal(handlers.onConnectionChange.mock.calls[0].arguments[1].permanent, true);
  socket.connect(handlers);
  assert.equal(clients.length, 1);
  assert.equal(handlers.onError.mock.callCount(), 2);
});

test("Token bị từ chối hai lần liên tiếp chỉ thử làm mới một lần", async (t) => {
  const { socket, clients, handlers } = mockSocket(t);
  const request = t.mock.method(globalThis, "fetch", async () => Response.json({ accessToken: "new" }));
  socket.connect(handlers);
  const error = { headers: { message: "Invalid bearer token" } };
  clients[0].onStompError(error);
  await new Promise((resolve) => setImmediate(resolve));
  clients[1].onStompError(error);
  assert.equal(request.mock.callCount(), 1);
  assert.equal(handlers.onConnectionChange.mock.calls[0].arguments[1].permanent, true);
  assert.match(handlers.onError.mock.calls[0].arguments[0].message, /hết hạn/);
});

for (const [message, expected] of [
  ["Account is blocked", /bị khóa/],
  ["Password change is required", /đổi mật khẩu/],
]) {
  test(`Dừng kết nối và báo lỗi tiếng Việt khi gặp ${message}`, (t) => {
    const { socket, clients, handlers } = mockSocket(t);
    socket.connect(handlers);
    clients[0].onStompError({ headers: { message } });
    assert.match(handlers.onError.mock.calls[0].arguments[0].message, expected);
    assert.equal(handlers.onConnectionChange.mock.calls[0].arguments[1].permanent, true);
  });
}

test("Không kết nối lại khi refresh hoàn tất sau khi ngắt phiên", async (t) => {
  const { socket, clients, handlers } = mockSocket(t);
  const refresh = Promise.withResolvers();
  t.mock.method(globalThis, "fetch", () => refresh.promise);
  socket.connect(handlers);
  clients[0].onStompError({ headers: { message: "Invalid bearer token" } });
  socket.disconnect();
  refresh.resolve(Response.json({ accessToken: "new" }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(clients.length, 1);
  assert.equal(handlers.onError.mock.callCount(), 0);
});

test("Xóa một phía giữ mốc hội thoại và không gọi nhầm API thu hồi", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  const cutoff = "2026-12-20T00:00:00Z";
  await chatService.clearConversation("c1", cutoff);
  await chatService.hideMessageForMe("m1");
  await chatService.recallMessage("m2");
  const calls = request.mock.calls.map(({ arguments: [url, options] }) =>
    [options.method, url.slice(url.indexOf("/chat/"))]);
  assert.deepEqual(calls, [
    ["DELETE", "/chat/conversations/c1/for-me?expectedClearedAt=" + encodeURIComponent(cutoff)],
    ["DELETE", "/chat/messages/m1/for-me"],
    ["POST", "/chat/messages/m2/recall"],
  ]);
});

test("Mốc đã đọc không lùi khi sự kiện đến muộn hoặc sai định dạng", () => {
  const latest = "2026-12-20T03:00:00Z";
  const older = "2026-12-20T09:00:00+07:00";
  for (const value of [older, latest, null, "invalid"]) {
    assert.equal(maxIsoTimestamp(latest, value), latest);
    assert.equal(maxIsoTimestamp(value, latest), latest);
  }
  assert.equal(maxIsoTimestamp(null, null), null);
});
