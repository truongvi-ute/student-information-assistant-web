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
const { documentService } = await import("../document.service.ts");
hooks.deregister();

test("Mở lại nguồn PDF đã lưu trữ phải nhận 403 dù trước đó đã xem được", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    new Response("PDF", { headers: { "X-Allow-Download": "true" } })
  );
  await documentService.previewDocument("quy-che");
  const source = await documentService.previewCitation("quy-che");
  assert.equal(source.allowDownload, true);

  request.mock.mockImplementation(async () => Response.json({ message: "Đã lưu trữ" }, { status: 403 }));
  await assert.rejects(documentService.previewCitation("quy-che"), { status: 403 });
  assert.equal(request.mock.callCount(), 3);
  assert.equal(request.mock.calls[2].arguments[1].cache, "no-store");
});

test("Nguồn PDF chỉ cho tải khi máy chủ trả X-Allow-Download là true", async (t) => {
  for (const value of [undefined, "false", "true"]) {
    const headers = value === undefined ? {} : { "X-Allow-Download": value };
    const request = t.mock.method(globalThis, "fetch", async () => new Response("PDF", { headers }));
    const source = await documentService.previewCitation("chuong-trinh");
    assert.equal(source.allowDownload, value === "true");
    request.mock.restore();
  }
});

test("Tài liệu bị lưu trữ khi đang xem: tải bị từ chối và không còn quyền xem", async (t) => {
  const paths = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    paths.push(url.split("/").at(-1));
    if (url.endsWith("/preview")) {
      return new Response("PDF", { headers: { "X-Allow-Download": "true" } });
    }
    return Response.json({ message: "Đã lưu trữ" }, { status: 403 });
  });

  const source = await documentService.previewCitation("quy-che");
  assert.equal(source.allowDownload, true);
  await assert.rejects(documentService.downloadCitation("quy-che"), { status: 403 });
  assert.deepEqual(paths, ["preview", "download", "content"]);
});

test("Chỉ mất quyền tải thì vẫn được xem nguồn", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/download")) return Response.json({}, { status: 403 });
    assert.ok(url.endsWith("/content"));
    return Response.json({ allowDownload: false, markdownContent: "Quy chế" });
  });
  assert.equal(await documentService.downloadCitation("quy-che"), null);
});

test("Tải thành công hoặc lỗi máy chủ không gọi lại API xem nguồn", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response("PDF"));
  const file = await documentService.downloadCitation("quy-che");
  assert.equal(await file.blob.text(), "PDF");

  request.mock.mockImplementation(async () => Response.json({}, { status: 500 }));
  await assert.rejects(documentService.downloadCitation("quy-che"), { status: 500 });
  assert.equal(request.mock.callCount(), 2);
});

test("Tải bản nháp giữ đúng tệp và quyền tắt tải xuống", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => Response.json({ documentId: "d1" }));
  const file = new File(["%PDF-1.4"], "quy-che.pdf", { type: "application/pdf" });
  await documentService.uploadDocument({ file, title: " Quy chế ", description: " Học vụ ", allowDownload: false });
  const [url, options] = request.mock.calls[0].arguments;
  assert.ok(url.endsWith("/documents"));
  assert.equal(options.method, "POST");
  assert.equal(options.body.get("file"), file);
  assert.equal(options.body.get("title"), "Quy chế");
  assert.equal(options.body.get("description"), "Học vụ");
  assert.equal(options.body.get("allowDownload"), "false");
});

test("Sửa nháp thiếu mô tả không gửi API, dữ liệu hợp lệ giữ quyền tải", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  const draft = { title: " Quy chế ", description: " ", allowDownload: false };
  await assert.rejects(documentService.updateDraft("d1", draft), /mô tả/);
  assert.equal(request.mock.callCount(), 0);
  await documentService.updateDraft("d1", { ...draft, description: " Học vụ " });
  const [url, options] = request.mock.calls[0].arguments;
  assert.ok(url.endsWith("/documents/d1/draft"));
  assert.equal(options.method, "PUT");
  assert.deepEqual(JSON.parse(options.body), { title: "Quy chế", description: "Học vụ", allowDownload: false });
});

test("Xóa nháp và yêu cầu ngừng sử dụng gọi hai API khác nhau", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  await documentService.deleteDraft("draft");
  await documentService.createDeleteRequest("active");
  const [[first, deletion], [second, proposal]] = request.mock.calls.map((call) => call.arguments);
  assert.ok(first.endsWith("/documents/draft/draft"));
  assert.equal(deletion.method, "DELETE");
  assert.ok(second.endsWith("/document-requests/documents/active/delete"));
  assert.equal(proposal.method, "POST");
});

test("Danh sách mới báo lưu trữ thì không dùng lại bản xem trước đã lưu", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response("PDF"));
  await documentService.previewDocument("archived");
  await documentService.previewDocument("archived");
  assert.equal(request.mock.callCount(), 1);
  request.mock.mockImplementation(async () =>
    Response.json([{ documentId: "archived", lifecycleStatus: "ARCHIVED", ragStatus: "DISABLED" }]));
  await documentService.getDocuments();
  request.mock.mockImplementation(async () => new Response(null, { status: 403 }));
  await assert.rejects(documentService.previewDocument("archived"), { status: 403 });
});
