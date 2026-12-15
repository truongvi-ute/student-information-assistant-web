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
