import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeDocumentDescription,
  validateDocumentDescription,
  validateDocumentFile,
  validateDocumentUpdateForm,
  validateDocumentUploadForm,
} from "../document.validation.ts";

const file = new File(["%PDF-1.4"], "quy-che.pdf");
const draft = { title: "Quy chế", description: null, allowDownload: true };

test("Chọn và lưu PDF, DOCX hợp lệ đến đúng 50 MiB", () => {
  for (const name of ["quy-che.pdf", "ke-hoach.docx"]) {
    for (const size of [20_971_521, 52_428_799, 52_428_800]) {
      const document = { name, size };
      assert.equal(validateDocumentFile(document), null);
      assert.deepEqual(validateDocumentUploadForm(document, draft.title, "Mô tả"), {
        file: null, title: null, description: null,
      });
    }
  }
});

test("Từ chối PDF và DOCX vượt 50 MiB một byte khi chọn và khi lưu", () => {
  for (const name of ["quy-che.pdf", "ke-hoach.docx"]) {
    const document = { name, size: 52_428_801 };
    const error = validateDocumentFile(document);
    assert.match(error, /50 MiB/);
    assert.equal(validateDocumentUploadForm(document, draft.title, "Mô tả").file, error);
  }
});

test("Từ chối tệp rỗng và sai phần mở rộng dù không vượt giới hạn", () => {
  assert.ok(validateDocumentFile(new File([], "quy-che.pdf")));
  assert.ok(validateDocumentFile(new File(["text"], "quy-che.txt")));
});

test("Lưu nháp trả đủ lỗi từng trường trong một lần kiểm tra", () => {
  const errors = validateDocumentUploadForm(null, "  ", "");
  assert.match(errors.file, /chọn tệp/);
  assert.match(errors.title, /nhập tên/);
  assert.match(errors.description, /nhập mô tả/);
  assert.equal(validateDocumentUploadForm(file, "a".repeat(255), "Mô tả").title, null);
  assert.ok(validateDocumentUploadForm(file, "a".repeat(256), "Mô tả").title);
});

test("Upload và sửa nháp đều yêu cầu mô tả có nội dung", () => {
  for (const value of [undefined, null, "", " \t\n", "\u00a0\u0085\u2007\ufeff"]) {
    assert.ok(validateDocumentDescription(value));
    assert.ok(validateDocumentUploadForm(file, draft.title, value).description);
    assert.ok(validateDocumentUpdateForm(draft, "Tên mới", value, false));
  }
});

test("Đếm ký tự Unicode sau khi bỏ khoảng trắng ở hai đầu", () => {
  const limit = "Đ".repeat(1999) + "📚";
  const padded = " \u00a0" + limit + "\n ";
  assert.equal(normalizeDocumentDescription(padded), limit);
  assert.equal(validateDocumentUploadForm(file, draft.title, padded).description, null);
  assert.equal(validateDocumentUpdateForm(draft, draft.title, padded, true), null);
  assert.ok(validateDocumentUploadForm(file, draft.title, limit + "x").description);
  assert.ok(validateDocumentUpdateForm(draft, draft.title, limit + "x", true));
});

test("Giữ xuống dòng trong mô tả và bỏ qua thay đổi chỉ thêm khoảng trắng hai đầu", () => {
  const current = { ...draft, description: "Mục 1\nMục 2" };
  const value = "  Mục 1\nMục 2  ";
  assert.equal(normalizeDocumentDescription(value), current.description);
  assert.match(validateDocumentUpdateForm(current, draft.title, value, true), /Chưa có/);
  assert.equal(validateDocumentUpdateForm(current, draft.title, value, false), null);
});
