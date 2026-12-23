import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeDocumentDescription,
  validateDocumentDescription,
  validateDocumentUpdateForm,
  validateDocumentUploadForm,
} from "../document.validation.ts";

const file = new File(["%PDF-1.4"], "quy-che.pdf");
const draft = { title: "Quy chế", description: null, allowDownload: true };

test("Upload và sửa nháp đều yêu cầu mô tả có nội dung", () => {
  for (const value of [undefined, null, "", " \t\n", "\u00a0\u0085\u2007\ufeff"]) {
    assert.ok(validateDocumentDescription(value));
    assert.ok(validateDocumentUploadForm(file, draft.title, value));
    assert.ok(validateDocumentUpdateForm(draft, "Tên mới", value, false));
  }
});

test("Đếm ký tự Unicode sau khi bỏ khoảng trắng ở hai đầu", () => {
  const limit = "Đ".repeat(1999) + "📚";
  const padded = " \u00a0" + limit + "\n ";
  assert.equal(normalizeDocumentDescription(padded), limit);
  assert.equal(validateDocumentUploadForm(file, draft.title, padded), null);
  assert.equal(validateDocumentUpdateForm(draft, draft.title, padded, true), null);
  assert.ok(validateDocumentUploadForm(file, draft.title, limit + "x"));
  assert.ok(validateDocumentUpdateForm(draft, draft.title, limit + "x", true));
});

test("Giữ xuống dòng trong mô tả và bỏ qua thay đổi chỉ thêm khoảng trắng hai đầu", () => {
  const current = { ...draft, description: "Mục 1\nMục 2" };
  const value = "  Mục 1\nMục 2  ";
  assert.equal(normalizeDocumentDescription(value), current.description);
  assert.match(validateDocumentUpdateForm(current, draft.title, value, true), /Chưa có/);
  assert.equal(validateDocumentUpdateForm(current, draft.title, value, false), null);
});

test("Chấp nhận PDF và DOCX đúng 20 MiB, từ chối khi vượt một byte", () => {
  const limit = 20 * 1024 * 1024;
  for (const name of ["Quy chế.PDF", "Đào tạo.docx"]) {
    const validate = (size) => validateDocumentUploadForm({ name, size }, "Quy chế", "Năm học");
    assert.equal(validate(limit), null);
    assert.match(validate(limit + 1), /20 MB/);
  }
});

test("Kiểm tra tệp trống, đuôi tệp và giới hạn tên, tiêu đề", () => {
  const validate = (input, title = "Quy chế") => validateDocumentUploadForm(input, title, "Đào tạo");
  assert.match(validate(null), /chọn tệp/);
  assert.match(validate({ name: "a.pdf", size: 0 }), /rỗng/);
  assert.match(validate({ name: "a.pdf.exe", size: 1 }), /PDF/);
  assert.match(validate({ name: "a".repeat(252) + ".pdf", size: 1 }), /255/);
  assert.match(validate(file, "  "), /tiêu đề/);
  assert.equal(validate(file, "a".repeat(255)), null);
  assert.match(validate(file, "a".repeat(256)), /255/);
});
