import type {
  DocumentItem,
  DocumentRagRequestResponse,
  DocumentRequestStatus,
} from "../types/document";

export function formatDateVi(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Định dạng dung lượng tệp gọn cho danh sách (làm tròn KB >= 10 KB, giữ MB 1-2 số lẻ).
 */
export function formatFileSizeCompact(bytes?: number | null): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 10) return `${kb.toFixed(1)} KB`;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MiB`;
}

/**
 * Rút gọn tên tệp ở phần giữa để luôn giữ lại phần đuôi phân biệt khi trùng tiêu đề.
 */
export function formatDistinguishingFilename(
  filename?: string | null,
  maxLen = 32
): string {
  const clean = filename?.trim() ?? "";
  if (!clean || clean.length <= maxLen) return clean;
  const keepHead = Math.max(8, Math.floor((maxLen - 1) * 0.42));
  const keepTail = Math.max(10, maxLen - 1 - keepHead);
  return `${clean.slice(0, keepHead)}…${clean.slice(clean.length - keepTail)}`;
}

const REQUEST_STATUS_PRIORITY: Record<DocumentRequestStatus, number> = {
  PENDING: 3,
  APPROVED: 2,
  REJECTED: 1,
};

function parseTimestampMs(value?: string | null): number {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

export interface DocumentRequestSummary {
  latestRequest: DocumentRagRequestResponse | null;
  displayRequest: DocumentRagRequestResponse | null;
  hasPendingRequest: boolean;
  hasApprovedAddRequest: boolean;
  latestRejectedAddRequest: DocumentRagRequestResponse | null;
}

/**
 * Tổng hợp các yêu cầu của một tài liệu theo thời gian mới nhất,
 * tránh để lý do từ chối cũ ghi đè trạng thái PENDING hoặc APPROVED mới hơn.
 */
export function summarizeDocumentRequests(
  requests: DocumentRagRequestResponse[],
  documentId: string
): DocumentRequestSummary {
  const docRequests = requests.filter((r) => r.documentId === documentId);

  if (docRequests.length === 0) {
    return {
      latestRequest: null,
      displayRequest: null,
      hasPendingRequest: false,
      hasApprovedAddRequest: false,
      latestRejectedAddRequest: null,
    };
  }

  const sorted = docRequests.sort((a, b) => {
    const createdDiff =
      parseTimestampMs(b.createdAt) - parseTimestampMs(a.createdAt);
    if (createdDiff !== 0) return createdDiff;

    const reviewedDiff =
      parseTimestampMs(b.reviewedAt) - parseTimestampMs(a.reviewedAt);
    if (reviewedDiff !== 0) return reviewedDiff;

    return (
      (REQUEST_STATUS_PRIORITY[b.status] ?? 0) -
      (REQUEST_STATUS_PRIORITY[a.status] ?? 0)
    );
  });

  const latestRequest = sorted[0] ?? null;
  const pendingRequest = sorted.find((r) => r.status === "PENDING") ?? null;
  const approvedAddRequest =
    sorted.find((r) => r.requestType === "ADD" && r.status === "APPROVED") ??
    null;

  const hasPendingRequest = pendingRequest !== null;
  const hasApprovedAddRequest = approvedAddRequest !== null;

  const displayRequest = pendingRequest ?? latestRequest;

  const latestRejectedAddRequest =
    !hasPendingRequest &&
    !hasApprovedAddRequest &&
    latestRequest?.requestType === "ADD" &&
    latestRequest.status === "REJECTED"
      ? latestRequest
      : null;

  return {
    latestRequest,
    displayRequest,
    hasPendingRequest,
    hasApprovedAddRequest,
    latestRejectedAddRequest,
  };
}

export function isRemovedDraft(request: DocumentRagRequestResponse): boolean {
  return (
    request.requestType === "ADD" &&
    request.status === "REJECTED" &&
    request.documentLifecycleStatus === null &&
    request.documentRagStatus === null
  );
}

export function matchesDocumentOwnerPure(
  doc: DocumentItem,
  userId?: string | number | null,
  userEmail?: string | null
): boolean {
  const normalizedUserId =
    userId !== undefined && userId !== null
      ? String(userId).trim().toLowerCase()
      : "";
  const uploaderId = doc.uploadedById?.trim().toLowerCase() ?? "";

  if (normalizedUserId && uploaderId) return normalizedUserId === uploaderId;
  if (uploaderId && !normalizedUserId) return false;

  const normalizedUserEmail = userEmail?.trim().toLowerCase() ?? "";
  const uploaderEmail = doc.uploadedByEmail?.trim().toLowerCase() ?? "";
  return Boolean(
    normalizedUserEmail && uploaderEmail && normalizedUserEmail === uploaderEmail
  );
}

/**
 * Tài liệu thuộc phạm vi "Cần xử lý" của Tư vấn viên khi và chỉ khi:
 * - Do chính Tư vấn viên hiện tại tải lên,
 * - Đang ở trạng thái DRAFT / NOT_INDEXED,
 * - Chưa có yêu cầu đang chờ duyệt (ADD/DELETE) và chưa có yêu cầu ADD đã được duyệt.
 * Khớp chính xác 3 trường hợp A, B, C trong bảng quyết định và loại trừ D, E, F, G, H, I, J, K.
 */
export function isAdvisorActionableDraft(
  doc: DocumentItem,
  requests: DocumentRagRequestResponse[],
  currentUserId?: string | number | null,
  currentUserEmail?: string | null
): boolean {
  if (!matchesDocumentOwnerPure(doc, currentUserId, currentUserEmail)) {
    return false;
  }
  if (doc.lifecycleStatus !== "DRAFT" || doc.ragStatus !== "NOT_INDEXED") {
    return false;
  }
  const summary = summarizeDocumentRequests(requests, doc.documentId);
  return !summary.hasPendingRequest && !summary.hasApprovedAddRequest;
}
