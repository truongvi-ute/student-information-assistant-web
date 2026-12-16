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
const { avatarService } = await import("../avatar.service.ts");
const { profileFields, profileService } = await import("../profile.service.ts");
const { authStorage } = await import("../../utils/auth-storage.ts");
hooks.deregister();

function tokenFor(sub) {
  return `test.${Buffer.from(JSON.stringify({ sub })).toString("base64url")}.test`;
}

const file = new File(["avatar"], "avatar.png", { type: "image/png" });
const accountChanged = { error: { code: "ACCOUNT_CHANGED" } };

test("Không lưu hoặc xóa ảnh khi tab khác đổi tài khoản hoặc đăng xuất", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  const token = t.mock.method(authStorage, "getToken", () => tokenFor("advisor"));
  for (const value of [tokenFor("advisor"), null]) {
    token.mock.mockImplementation(() => value);
    await assert.rejects(avatarService.update("student", file), accountChanged);
    await assert.rejects(avatarService.remove("student"), accountChanged);
  }
  assert.equal(request.mock.callCount(), 0);
});

test("Không gửi lại thao tác ảnh nếu refresh trả về tài khoản khác", async (t) => {
  let token = tokenFor("student");
  t.mock.method(authStorage, "getToken", () => token);
  t.mock.method(authStorage, "setToken", (value) => { token = value; });
  const request = t.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/auth/refresh")
      ? Response.json({ accessToken: tokenFor("advisor") })
      : new Response(null, { status: 401 })
  );

  await assert.rejects(avatarService.update("student", file), accountChanged);
  token = tokenFor("student");
  await assert.rejects(avatarService.remove("student"), accountChanged);
  assert.deepEqual(request.mock.calls.map((call) => call.arguments[1].method), ["PUT", "POST", "DELETE", "POST"]);
});

test("Cho phép gửi lại ảnh sau khi làm mới token cùng tài khoản", async (t) => {
  let token = tokenFor("student");
  t.mock.method(authStorage, "getToken", () => token);
  t.mock.method(authStorage, "setToken", (value) => { token = value; });
  const refreshed = tokenFor("student") + "-new";
  const request = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/auth/refresh")) return Response.json({ accessToken: refreshed });
    return new Response(null, { status: options.headers.Authorization === `Bearer ${refreshed}` ? 204 : 401 });
  });

  await avatarService.update("student", file);
  assert.equal(request.mock.callCount(), 3);
  assert.equal(request.mock.calls[2].arguments[1].body.get("file"), file);
});

test("Tải lại ảnh cùng người liên hệ sau khi họ xóa rồi thay ảnh", async (t) => {
  const responses = [new Response("old"), new Response(null, { status: 404 }), new Response("new")];
  t.mock.method(globalThis, "fetch", async () => responses.shift());
  assert.equal(await (await avatarService.get("student")).text(), "old");
  assert.equal(await avatarService.get("student"), null);
  assert.equal(await (await avatarService.get("student")).text(), "new");
});

test("Lưu ảnh và thông tin học vụ một lần, bỏ chọn khóa và giữ ngành cũ", async (t) => {
  const student = {
    accountId: "student", role: "STUDENT", fullName: "An",
    studentProfile: { major: { id: "old", status: "INACTIVE" }, cohort: { id: "2023" } },
  };
  t.mock.method(authStorage, "getToken", () => tokenFor("student"));
  const request = t.mock.method(globalThis, "fetch", async () => Response.json(student));
  await profileService.update(student, {
    ...profileFields(student), cohortId: "", fullName: " Minh An ", phoneNumber: "0900000000",
  }, file);
  assert.equal(request.mock.callCount(), 1);
  const [url, options] = request.mock.calls[0].arguments;
  assert.ok(url.endsWith("/users/me"));
  assert.equal(options.method, "PATCH");
  assert.deepEqual([...options.body], [["fullName", "Minh An"], ["cohortId", ""], ["file", file]]);
});

test("Chỉ xóa ảnh khi được yêu cầu và không gửi thông tin chỉ đọc", async (t) => {
  const advisor = {
    accountId: "advisor", role: "ADVISOR", fullName: "Trang",
    advisorProfile: { departmentName: "Đào tạo", phoneNumber: "0900000000", note: "Sáng thứ Hai" },
  };
  t.mock.method(authStorage, "getToken", () => tokenFor("advisor"));
  const request = t.mock.method(globalThis, "fetch", async () => Response.json(advisor));
  const draft = { ...profileFields(advisor), phoneNumber: "", departmentName: "Khác", role: "ADMIN" };
  await profileService.update(advisor, draft);
  await profileService.update(advisor, draft, null);
  assert.deepEqual([...request.mock.calls[0].arguments[1].body], [["phoneNumber", ""]]);
  assert.deepEqual([...request.mock.calls[1].arguments[1].body], [["phoneNumber", ""], ["removeAvatar", "true"]]);
});

test("Không gửi hồ sơ hoặc ảnh nếu phiên đã đổi tài khoản", async (t) => {
  t.mock.method(authStorage, "getToken", () => tokenFor("admin"));
  const request = t.mock.method(globalThis, "fetch");
  const profile = { accountId: "student", fullName: "An", role: "STUDENT" };
  await assert.rejects(profileService.update(profile, { fullName: "Minh" }, file), accountChanged);
  assert.equal(request.mock.callCount(), 0);
});
