import assert from "node:assert/strict";
import test from "node:test";
import {
  formatFileSize,
  normalizeDocumentDescription,
  validateDocumentDescription,
  validateDocumentFile,
  validateDocumentUpdateForm,
  validateDocumentUploadForm,
} from "../document.validation.ts";

const file = new File(["%PDF-1.4"], "quy-che.pdf");
const draft = { title: "Quy chế", description: null, allowDownload: true };

test("Chọn và lưu PDF, DOCX hợp lệ đến đúng 50 MB", () => {
  for (const name of ["Quy chế.PDF", "Đào tạo.docx"]) {
    for (const size of [20_971_521, 49_999_999, 50_000_000]) {
      const document = { name, size };
      assert.equal(validateDocumentFile(document), null);
      assert.deepEqual(validateDocumentUploadForm(document, draft.title, "Mô tả"), {
        file: null, title: null, description: null,
      });
    }
  }
});

test("Từ chối PDF và DOCX vượt 50 MB một byte khi chọn và khi lưu", () => {
  for (const name of ["Quy chế.PDF", "Đào tạo.docx"]) {
    const document = { name, size: 50_000_001 };
    const error = validateDocumentFile(document);
    assert.equal(error, "Dung lượng tệp không được vượt quá 50 MB.");
    assert.equal(validateDocumentUploadForm(document, draft.title, "Mô tả").file, error);
  }
});

test("Từ chối tệp rỗng và sai phần mở rộng dù không vượt giới hạn", () => {
  assert.ok(validateDocumentFile(new File([], "quy-che.pdf")));
  assert.match(validateDocumentFile({ name: "a.pdf.exe", size: 1 }), /PDF/);
  assert.match(validateDocumentFile({ name: "a".repeat(252) + ".pdf", size: 1 }), /255/);
});

test("Hiển thị dung lượng tài liệu theo hệ thập phân", () => {
  assert.equal(formatFileSize(1_000), "1.0 KB");
  assert.equal(formatFileSize(1_000_000), "1.00 MB");
  assert.equal(formatFileSize(50_000_000), "50.00 MB");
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
