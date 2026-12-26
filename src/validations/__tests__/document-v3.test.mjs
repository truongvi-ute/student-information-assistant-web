import assert from "node:assert/strict";
import test from "node:test";
import {
  formatDateVi,
  formatDistinguishingFilename,
  formatFileSizeCompact,
  isAdvisorActionableDraft,
  isRemovedDraft,
  summarizeDocumentRequests,
} from "../document.v3-helpers.ts";

const OWNER_ID = "adv-1";
const OWNER_EMAIL = "minhanh.adv@hcmute.edu.vn";

function makeDoc(overrides) {
  return {
    documentId: "doc-1",
    title: "Tài liệu mẫu",
    description: "Mô tả hợp lệ tối thiểu cho tài liệu đào tạo.",
    allowDownload: true,
    originalFilename: "tai-lieu.pdf",
    mimeType: "application/pdf",
    sizeBytes: 512000,
    lifecycleStatus: "DRAFT",
    ragStatus: "NOT_INDEXED",
    uploadedById: OWNER_ID,
    uploadedByEmail: OWNER_EMAIL,
    uploadedByName: "Nguyễn Minh Anh",
    createdAt: "2026-09-05T08:00:00Z",
    ...overrides,
  };
}

function makeReq(overrides) {
  return {
    id: "req-1",
    documentId: "doc-1",
    documentTitle: "Tài liệu mẫu",
    requestedByName: "Nguyễn Minh Anh",
    requestType: "ADD",
    status: "PENDING",
    rejectionReason: null,
    createdAt: "2026-09-10T08:00:00Z",
    reviewedAt: null,
    ...overrides,
  };
}

test("isAdvisorActionableDraft khớp chính xác A, B, C và loại trừ D, E, F, G, H, I, J, K", () => {
  // A: Bản nháp của mình, đủ mô tả, chưa gửi
  assert.equal(
    isAdvisorActionableDraft(makeDoc({ documentId: "A" }), [], OWNER_ID, OWNER_EMAIL),
    true
  );

  // B: Bản nháp của mình, thiếu mô tả, chưa gửi
  assert.equal(
    isAdvisorActionableDraft(
      makeDoc({ documentId: "B", description: "" }),
      [],
      OWNER_ID,
      OWNER_EMAIL
    ),
    true
  );

  // C: Bản nháp của mình, ADD bị từ chối gần nhất, không có PENDING
  assert.equal(
    isAdvisorActionableDraft(
      makeDoc({ documentId: "C" }),
      [
        makeReq({
          documentId: "C",
          requestType: "ADD",
          status: "REJECTED",
          rejectionReason: "Cần bổ sung mô tả.",
        }),
      ],
      OWNER_ID,
      OWNER_EMAIL
    ),
    true
  );

  // D: Bản nháp của mình từng bị từ chối nhưng đã gửi lại và đang PENDING
  assert.equal(
    isAdvisorActionableDraft(
      makeDoc({ documentId: "D" }),
      [
        makeReq({
          id: "r1",
          documentId: "D",
          status: "REJECTED",
          createdAt: "2026-09-08T08:00:00Z",
        }),
        makeReq({
          id: "r2",
          documentId: "D",
          status: "PENDING",
          createdAt: "2026-09-10T08:00:00Z",
        }),
      ],
      OWNER_ID,
      OWNER_EMAIL
    ),
    false
  );

  // E: DRAFT / PROCESSING
  assert.equal(
    isAdvisorActionableDraft(
      makeDoc({ documentId: "E", ragStatus: "PROCESSING" }),
      [],
      OWNER_ID,
      OWNER_EMAIL
    ),
    false
  );

  // F: DRAFT / FAILED (Admin xử lý lại)
  assert.equal(
    isAdvisorActionableDraft(
      makeDoc({ documentId: "F", ragStatus: "FAILED" }),
      [],
      OWNER_ID,
      OWNER_EMAIL
    ),
    false
  );

  // G / H / I: ACTIVE / READY (kể cả khi DELETE bị từ chối)
  assert.equal(
    isAdvisorActionableDraft(
      makeDoc({ documentId: "I", lifecycleStatus: "ACTIVE", ragStatus: "READY" }),
      [makeReq({ documentId: "I", requestType: "DELETE", status: "REJECTED" })],
      OWNER_ID,
      OWNER_EMAIL
    ),
    false
  );

  // J: ARCHIVED
  assert.equal(
    isAdvisorActionableDraft(
      makeDoc({ documentId: "J", lifecycleStatus: "ARCHIVED", ragStatus: "DISABLED" }),
      [],
      OWNER_ID,
      OWNER_EMAIL
    ),
    false
  );

  // Bản nháp của người khác
  assert.equal(
    isAdvisorActionableDraft(
      makeDoc({ documentId: "other", uploadedById: "adv-2", uploadedByEmail: "other@hcmute.edu.vn" }),
      [],
      OWNER_ID,
      OWNER_EMAIL
    ),
    false
  );
});

test("Chỉ đánh dấu đã xóa khi yêu cầu ADD bị từ chối có cả hai trạng thái null", () => {
  const removed = makeReq({
    status: "REJECTED",
    documentLifecycleStatus: null,
    documentRagStatus: null,
  });
  assert.equal(isRemovedDraft(removed), true);
  assert.equal(isRemovedDraft(makeReq({ status: "REJECTED" })), false);
  assert.equal(isRemovedDraft({ ...removed, status: "PENDING" }), false);
  assert.equal(isRemovedDraft({ ...removed, requestType: "DELETE" }), false);
  assert.equal(isRemovedDraft({ ...removed, documentLifecycleStatus: "DRAFT" }), false);
  assert.equal(isRemovedDraft({ ...removed, documentRagStatus: "NOT_INDEXED" }), false);
});

test("Chỉ gửi lại từ lần từ chối gần nhất và khóa gửi lại khi đã có yêu cầu mới", () => {
  const first = makeReq({ status: "REJECTED", rejectionReason: "Thiếu mô tả" });
  const latest = makeReq({
    id: "req-2", status: "REJECTED", rejectionReason: "Sai học kỳ",
    createdAt: "2026-09-11T08:00:00Z",
  });
  const pending = makeReq({ id: "req-3", createdAt: "2026-09-12T08:00:00Z" });
  assert.equal(summarizeDocumentRequests([first, latest], "doc-1").latestRejectedAddRequest, latest);
  assert.equal(summarizeDocumentRequests([pending, latest, first], "doc-1").latestRejectedAddRequest, null);
});

test("formatDateVi luôn chuẩn dd/mm/yyyy hai chữ số", () => {
  assert.equal(formatDateVi("2026-09-05T08:00:00Z"), "05/09/2026");
  assert.equal(formatDateVi("2026-01-02T01:00:00Z"), "02/01/2026");
  assert.equal(formatDateVi(null), "—");
});

test("formatFileSizeCompact làm tròn KB >= 10 KB và giữ định dạng MB rõ ràng", () => {
  assert.equal(formatFileSizeCompact(50_000_000), "50.0 MB");
  assert.equal(formatFileSizeCompact(1_000_000), "1.00 MB");
  assert.equal(formatFileSizeCompact(512000), "512 KB");
  assert.equal(formatFileSizeCompact(920473), "920 KB");
  assert.equal(formatFileSizeCompact(284672), "285 KB");
  assert.equal(formatFileSizeCompact(1478656), "1.48 MB");
  assert.equal(formatFileSizeCompact(5120), "5.1 KB");
});

test("formatDistinguishingFilename giữ lại phần đuôi phân biệt khi tên tệp dài", () => {
  const shortened = formatDistinguishingFilename(
    "so-tay-co-van-hoc-tap-hoc-ky-2-phu-luc.pdf",
    30
  );
  assert.ok(shortened.includes("…"));
  assert.ok(shortened.endsWith("-phu-luc.pdf"));
  assert.ok(shortened.length <= 30);
});
