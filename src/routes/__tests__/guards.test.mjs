import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const hooks = registerHooks({
  resolve(name, context, next) {
    return next(["./paths", "./config"].includes(name) ? name + ".ts" : name, context);
  },
});
const { determineRedirect, getSafePostLoginRedirect, isPublicRoute } = await import("../guards.ts");
const { buildVerifyOtpUrl, buildRegisterUrl } = await import("../paths.ts");
hooks.deregister();

test("Khách được hỏi Chatbot, cần đăng nhập để tư vấn hoặc quản lý", () => {
  assert.ok(isPublicRoute("/chatbot/"));
  assert.equal(determineRedirect("/chatbot", false), null);
  for (const path of ["/chat", "/profile", "/advisor/documents", "/admin/users?tab=1"]) {
    assert.equal(determineRedirect(path, false), "/login?redirect=" + encodeURIComponent(path));
  }
  assert.equal(determineRedirect("/change-password", false), "/login");
});

test("Đổi mật khẩu lần đầu được ưu tiên và không tạo vòng lặp", () => {
  for (const role of ["ADVISOR", "ADMIN"]) {
    assert.equal(determineRedirect("/login", true, role, true), "/change-password");
    assert.equal(determineRedirect("/profile", true, role, true), "/change-password");
    assert.equal(determineRedirect("/change-password/", true, role, true), null);
  }
});

test("Đúng trang mặc định và giới hạn truy cập theo vai trò", () => {
  for (const role of ["STUDENT", "ADVISOR", "ADMIN"]) {
    const home = role === "ADMIN" ? "/admin/documents" : "/chat";
    assert.equal(determineRedirect("/login", true, role), home);
    assert.equal(determineRedirect(home, true, role), null);
    assert.equal(determineRedirect("/admin/users/42#info", true, role), role === "ADMIN" ? null : home);
    assert.equal(determineRedirect("/advisor/documents", true, role), role === "ADVISOR" ? null : home);
    assert.equal(determineRedirect("/chat", true, role), role === "ADMIN" ? home : null);
    assert.equal(determineRedirect("/chatbot", true, role), role === "STUDENT" ? null : home);
  }
  assert.equal(determineRedirect("/chatbot", false), null);
  assert.equal(determineRedirect("/admin", true, "ADMIN"), "/admin/documents");
  assert.equal(determineRedirect("/advisor", true, "ADVISOR"), "/chat");
});

test("Sau đăng nhập chặn redirect sang route sai vai trò", () => {
  assert.equal(getSafePostLoginRedirect("/chat", "ADMIN"), "/admin/documents");
  assert.equal(getSafePostLoginRedirect("/chatbot?q=abc", "ADMIN"), "/admin/documents");
  assert.equal(getSafePostLoginRedirect("/chatbot", "ADVISOR"), "/chat");
  assert.equal(getSafePostLoginRedirect("/admin/users", "ADVISOR"), "/chat");
  assert.equal(getSafePostLoginRedirect("/advisor/documents", "STUDENT"), "/chat");
});

test("Sau đăng nhập giữ nguyên đường dẫn nội bộ, tham số và vị trí trên trang", () => {
  const path = "/chatbot?conversation=abc#message-1";
  assert.equal(getSafePostLoginRedirect(path, "STUDENT"), path);
});

test("Bỏ qua địa chỉ ngoài hệ thống và đường dẫn không hợp lệ sau đăng nhập", () => {
  for (const path of ["https://example.com", "//example.com", "/\\example.com", "/chat\nbot"]) {
    assert.equal(getSafePostLoginRedirect(path, "ADMIN"), "/admin/documents");
  }
});

test("Không đưa người đã đăng nhập quay lại đăng nhập, đăng ký hoặc xác thực OTP", () => {
  for (const path of ["/login?redirect=%2Fchat", "/register/", "/verify-otp#code"]) {
    assert.equal(getSafePostLoginRedirect(path, "ADVISOR"), "/chat");
  }
});

test("Giữ đúng bí danh email khi chuyển bước đăng ký và xác thực", () => {
  const email = "sv+test@example.com";
  assert.equal(buildRegisterUrl(), "/register");
  for (const path of [buildRegisterUrl({ email }), buildVerifyOtpUrl({ email })]) {
    assert.equal(new URL(path, "https://example.com").searchParams.get("email"), email);
  }
});
