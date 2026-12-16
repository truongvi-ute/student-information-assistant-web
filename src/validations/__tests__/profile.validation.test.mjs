import assert from "node:assert/strict";
import test from "node:test";
import { profileServerError, validateProfile } from "../profile.validation.ts";

test("Họ tên từ 1 đến 150 ký tự, từ chối tên chỉ gồm khoảng trắng", () => {
  for (const fullName of ["", " \t", "\u00a0\u200b\ufeff", "A".repeat(151)]) {
    assert.ok(validateProfile({ fullName }).fullName);
  }
  for (const fullName of ["A", "Đ".repeat(150), " Nguyễn An "]) {
    assert.deepEqual(validateProfile({ fullName }), {});
  }
});

test("Tư vấn viên có thể để trống hoặc nhập đúng 10 chữ số", () => {
  for (const phoneNumber of ["", "  ", "0900000000"]) {
    assert.deepEqual(validateProfile({ fullName: "An", phoneNumber }), {});
  }
  for (const phoneNumber of ["090000000", "09000000001", "090000000X"]) {
    assert.ok(validateProfile({ fullName: "An", phoneNumber }).phoneNumber);
  }
});

test("Lỗi từ Backend #90 hiển thị đúng tại trường tương ứng", () => {
  for (const [label, key] of [["Major", "majorId"], ["Education system", "educationSystemId"], ["Cohort", "cohortId"]]) {
    assert.ok(profileServerError(400, label + " does not exist or is inactive")[key]);
  }
  assert.ok(profileServerError(400, "Avatar must be a valid JPG, JPEG or PNG image").file);
  assert.ok(profileServerError(413, "").file);
  assert.ok(profileServerError(503, "").form);
});
