import assert from "node:assert/strict";
import test from "node:test";
import {
  validateAuthEmail,
  validateFullName,
  validateLoginForm,
  validateOtp,
  validatePasswordPolicy,
  validateRegisterForm,
  validateResetPassword,
} from "../auth.validation.ts";

test("Đăng nhập phân biệt email bị bỏ trống, sai định dạng và hợp lệ", () => {
  assert.match(validateLoginForm("   ", "abc123"), /nhập địa chỉ email/i);
  assert.match(validateLoginForm("sv@", "abc123"), /email không đúng định dạng/i);
  assert.equal(validateLoginForm(" sv+test@example.com ", "abc123"), null);
});

test("Đăng nhập yêu cầu mật khẩu và kiểm tra biên 6 ký tự", () => {
  const email = "sv@example.com";
  assert.match(validateLoginForm(email, ""), /nhập mật khẩu/);
  assert.match(validateLoginForm(email, "abc12"), /ít nhất 6 ký tự/);
  assert.equal(validateLoginForm(email, "abc123"), null);
});

test("OTP phải có đúng 6 chữ số và được phép bắt đầu bằng số 0", () => {
  assert.equal(validateOtp("012345"), null);
  for (const otp of ["", "12345", "1234567", "12345a", "12 345"]) {
    assert.match(validateOtp(otp), /6 chữ số/);
  }
});

test("Đặt lại mật khẩu từ chối xác nhận trống hoặc không khớp", () => {
  for (const confirmation of ["", "pass123"]) {
    assert.match(validateResetPassword("Pass123", confirmation), /không trùng khớp/);
  }
});

test("Temporary passwords must contain 6 to 72 characters", () => {
  assert.ok(validatePasswordPolicy("abc12"));
  assert.equal(validatePasswordPolicy("abc123"), null);
  assert.equal(validatePasswordPolicy("a".repeat(71) + "1"), null);
  assert.ok(validatePasswordPolicy("a".repeat(72) + "1"));
});

test("PasswordPolicy accepts Vietnamese letters and requires a letter and a digit", () => {
  assert.equal(validatePasswordPolicy("Đỗ1234"), null);
  assert.equal(validatePasswordPolicy("Đỗ１２３４"), null);
  assert.ok(validatePasswordPolicy("123456"));
  assert.ok(validatePasswordPolicy("abcdef"));
  assert.ok(validatePasswordPolicy("      "));
});

test("Registration and password reset apply the same password policy", () => {
  for (const password of ["Đỗ1234", "123456", "abc12", "a".repeat(72) + "1"]) {
    const valid = password === "Đỗ1234";
    assert.equal(validateRegisterForm("An", "an@example.com", password, password, true).password === null, valid);
    assert.equal(validateResetPassword(password, password) === null, valid);
  }
});

test("registration reports each field independently and clears corrected errors", () => {
  const errors = validateRegisterForm("", "invalid", "123", "456", false);
  assert.ok(errors.fullName);
  assert.ok(errors.email);
  assert.match(errors.password, /6 ký tự/);
  assert.match(errors.confirmPassword, /không khớp/);
  assert.match(errors.consent, /đồng ý/);

  const corrected = validateRegisterForm("An", "an@example.com", "Pass123", "Pass123", false);
  assert.equal(corrected.password, null);
  assert.equal(corrected.confirmPassword, null);
  assert.ok(corrected.consent);

  const valid = validateRegisterForm("An", "an@example.com", "Pass123", "Pass123", true);
  assert.ok(Object.values(valid).every(error => error === null));
});

test("registration distinguishes missing confirmation from a mismatch", () => {
  const errors = validateRegisterForm("An", "an@example.com", "Pass123", "", true);
  assert.equal(errors.password, null);
  assert.equal(errors.confirmPassword, "Vui lòng xác nhận mật khẩu.");
});

test("Passwords are limited to 72 UTF-8 bytes before BCrypt encoding", () => {
  const valid = "Đ".repeat(35) + "12";
  assert.equal(validatePasswordPolicy(valid), null);
  assert.equal(validateResetPassword(valid, valid), null);

  for (const password of ["Đ".repeat(36) + "1", "Đ".repeat(36) + "12"]) {
    assert.match(validatePasswordPolicy(password), /72 byte/);
    assert.match(validateRegisterForm("An", "an@example.com", password, password, true).password, /72 byte/);
    assert.match(validateResetPassword(password, password), /72 byte/);
  }
});

test("registration checks the trimmed full name at the 150 character boundary", () => {
  const name = "Đ".repeat(150);
  assert.equal(validateFullName(" " + name + " "), null);
  assert.equal(validateRegisterForm(name, "an@example.com", "Pass123", "Pass123", true).fullName, null);
  assert.match(validateRegisterForm(name + "A", "an@example.com", "Pass123", "Pass123", true).fullName, /150/);
  assert.ok(validateFullName("   "));
});

test("registration and recovery validate the normalized email up to 255 characters", () => {
  const email = "a@" + "a".repeat(63) + "." + "b".repeat(63) + "." + "c".repeat(63) + "." + "d".repeat(61);
  assert.equal(email.length, 255);
  assert.equal(validateAuthEmail(" " + email.toUpperCase() + " "), null);
  assert.equal(validateRegisterForm("An", email, "Pass123", "Pass123", true).email, null);
  assert.match(validateAuthEmail(email + "x"), /255/);
  assert.match(validateRegisterForm("An", email + "x", "Pass123", "Pass123", true).email, /255/);
  assert.ok(validateAuthEmail("missing-domain"));
});
