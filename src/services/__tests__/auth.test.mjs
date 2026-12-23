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
const { authService } = await import("../auth.service.ts");
const { authStorage } = await import("../../utils/auth-storage.ts");
const { apiClient, AUTH_SESSION_EXPIRED_EVENT } = await import("../../lib/api/api-client.ts");
hooks.deregister();

test.beforeEach(() => {
  const data = new Map();
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  globalThis.window = Object.assign(new EventTarget(), { localStorage: storage });
});

const email = "sv@example.com";
const login = { email, password: " demo " };

test("Đăng nhập thay phiên cũ, giữ nguyên mật khẩu và ghi nhớ email khi được chọn", async (t) => {
  authStorage.setUser({ id: "old" });
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ accessToken: "new", user: { id: "sv" }, role: "STUDENT" }));
  await authService.login({ ...login, email: " " + email, rememberMe: true });
  assert.deepEqual(JSON.parse(fetch.mock.calls[0].arguments[1].body), login);
  assert.equal(authStorage.getToken(), "new");
  assert.deepEqual(authStorage.getUser(), { id: "sv", role: "STUDENT", mustChangePassword: false });
  assert.equal(authStorage.getRememberedEmail(), email);
});

test("Lấy hồ sơ sau đăng nhập vẫn giữ yêu cầu đổi mật khẩu lần đầu", async (t) => {
  authStorage.setRememberedEmail(email);
  t.mock.method(globalThis, "fetch", async (url) => Response.json(url.endsWith("/auth/login")
    ? { accessToken: "first", mustChangePassword: true }
    : { accountId: "a", role: "ADVISOR" }));
  await authService.login(login);
  assert.equal(authStorage.getUser().id, "a");
  assert.equal(authStorage.getUser().mustChangePassword, true);
  assert.equal(authStorage.getRememberedEmail(), "");
});

test("Sai mật khẩu không gọi refresh, tài khoản bị khóa nhận thời gian chờ", async (t) => {
  authStorage.setToken("old");
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({}, { status: 401 }));
  await assert.rejects(authService.login(login), { status: 401 });
  assert.equal(fetch.mock.callCount(), 1);
  fetch.mock.mockImplementation(async () =>
    Response.json({ message: "Tạm khóa", lockRemainingSeconds: 45 }, { status: 429 }));
  await assert.rejects(authService.login(login), { status: 429, message: /45 giây/ });
});

test("Hai yêu cầu 401 dùng chung một refresh và gửi lại với token mới", async (t) => {
  authStorage.setToken("old");
  const refresh = Promise.withResolvers();
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/auth/refresh")) {
      calls.push("refresh");
      return refresh.promise;
    }
    const token = options.headers.Authorization;
    calls.push(token);
    return token === "Bearer new" ? Response.json("ok") : Response.json({}, { status: 401 });
  });
  const results = Promise.all([apiClient.get("/users/me"), apiClient.get("/notifications")]);
  await new Promise((resolve) => setImmediate(resolve));
  refresh.resolve(Response.json({ accessToken: "new" }));
  assert.deepEqual(await results, ["ok", "ok"]);
  assert.deepEqual(calls, ["Bearer old", "Bearer old", "refresh", "Bearer new", "Bearer new"]);
});

test("Refresh bị từ chối xóa phiên và báo hết hạn đúng một lần", async (t) => {
  authStorage.setToken("old");
  authStorage.setUser({ id: "sv" });
  const expired = t.mock.fn();
  window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, expired);
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({}, { status: 401 }));
  await assert.rejects(apiClient.get("/users/me"), { status: 401 });
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(expired.mock.callCount(), 1);
  assert.equal(authStorage.isAuthenticated(), false);
  assert.equal(authStorage.getUser(), null);
});

test("Dừng sau một lần gửi lại nếu token mới vẫn bị từ chối", async (t) => {
  authStorage.setToken("old");
  const fetch = t.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/auth/refresh") ? Response.json({ accessToken: "new" }) : Response.json({}, { status: 401 }));
  await assert.rejects(apiClient.get("/users/me"), { status: 401 });
  assert.equal(fetch.mock.callCount(), 3);
});

test("Đăng xuất khi mất mạng vẫn xóa phiên cục bộ", async (t) => {
  authStorage.setToken("old");
  authStorage.setUser({ id: "sv" });
  const fetch = t.mock.method(globalThis, "fetch", async () => { throw new TypeError("offline"); });
  await authService.logout();
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.ok(url.endsWith("/auth/logout"));
  assert.equal(options.method, "POST");
  assert.equal(authStorage.getToken(), null);
  assert.equal(authStorage.getUser(), null);
});

test("Không sử dụng hồ sơ hoặc token lỗi", () => {
  localStorage.setItem("hcmute_user_profile", "{");
  assert.equal(authStorage.getUser(), null);
  assert.equal(authStorage.getAccountId("invalid"), null);
  assert.equal(authStorage.getAccountId("test.!.test"), null);
});

test("Xác thực OTP chuẩn hóa email, giữ số 0 đầu và đúng phiên đăng ký", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  const data = { email: " SV@example.com ", otp: " 012345 " };
  await authService.verifyRegistration({ ...data, registrationId: "reg" });
  await authService.verifyForgotPasswordOtp(data);
  assert.equal(fetch.mock.callCount(), 2);
  const endpoints = ["/auth/register/verify-otp", "/auth/forgot-password/verify-otp"];
  const bodies = fetch.mock.calls.map(({ arguments: [url, options] }, index) => {
    assert.ok(url.endsWith(endpoints[index]));
    assert.equal(options.method, "POST");
    return JSON.parse(options.body);
  });
  assert.deepEqual(bodies, [{ email, otp: "012345", registrationId: "reg" }, { email, otp: "012345" }]);
});
