import assert from "node:assert/strict";
import test from "node:test";
import {
  validatePasswordPolicy,
  validateRegisterForm,
  validateResetPassword,
} from "../auth.validation.ts";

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
    assert.equal(validateRegisterForm("An", "an@example.com", password, password, true) === null, valid);
    assert.equal(validateResetPassword(password, password) === null, valid);
  }
});

test("Passwords are limited to 72 UTF-8 bytes before BCrypt encoding", () => {
  const valid = "Đ".repeat(35) + "12";
  assert.equal(validatePasswordPolicy(valid), null);
  assert.equal(validateResetPassword(valid, valid), null);

  for (const password of ["Đ".repeat(36) + "1", "Đ".repeat(36) + "12"]) {
    assert.match(validatePasswordPolicy(password), /72 byte/);
    assert.match(validateRegisterForm("An", "an@example.com", password, password, true), /72 byte/);
    assert.match(validateResetPassword(password, password), /72 byte/);
  }
});
