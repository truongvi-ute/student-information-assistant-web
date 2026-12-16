import {
  AlertCircle,
  Archive,
  Ban,
  CheckCircle2,
  Clock,
  FileClock,
  Loader2,
  XCircle,
} from "@/components/icons/hugeicons";
import type {
  DocumentLifecycleStatus,
  DocumentRagStatus,
  DocumentRequestStatus,
  DocumentRequestType,
} from "@/types/document";
export {
  formatDateVi,
  formatDistinguishingFilename,
  formatFileSizeCompact,
  summarizeDocumentRequests,
  type DocumentRequestSummary,
} from "@/validations/document.v3-helpers";

export type DocumentProcessingCode =
  | "NOT_INDEXED"
  | "PROCESSING"
  | "FAILED"
  | "READY"
  | "STOPPED"
  | "UNCONFIRMED";

export interface DocumentProcessingInfo {
  code: DocumentProcessingCode;
  label: string;
  isReady: boolean;
}

/**
 * Chuẩn hóa cặp trạng thái vòng đời và trạng thái xử lý RAG thành nhãn hiển thị thống nhất.
 * Chỉ ACTIVE + READY mới được coi là sẵn sàng cho Chatbot sử dụng.
 */
export function getDocumentProcessingInfo(
  lifecycleStatus: DocumentLifecycleStatus,
  ragStatus: DocumentRagStatus
): DocumentProcessingInfo {
  if (lifecycleStatus === "ARCHIVED") {
    return {
      code: "STOPPED",
      label: "Đã ngừng sử dụng",
      isReady: false,
    };
  }

  if (lifecycleStatus === "ACTIVE" && ragStatus === "READY") {
    return {
      code: "READY",
      label: "Sẵn sàng sử dụng",
      isReady: true,
    };
  }

  switch (ragStatus) {
    case "NOT_INDEXED":
      return {
        code: "NOT_INDEXED",
        label: "Chưa xử lý",
        isReady: false,
      };
    case "PROCESSING":
      return {
        code: "PROCESSING",
        label: "Đang xử lý",
        isReady: false,
      };
    case "FAILED":
      return {
        code: "FAILED",
        label: "Xử lý thất bại",
        isReady: false,
      };
    case "DISABLED":
      return {
        code: "STOPPED",
        label: "Đã ngừng sử dụng",
        isReady: false,
      };
    default:
      return {
        code: "UNCONFIRMED",
        label: "Chưa sẵn sàng",
        isReady: false,
      };
  }
}

export function formatDateTimeVi(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Kiểm tra tệp tài liệu có phải PDF dựa trên MIME type hoặc phần mở rộng tên tệp.
 */
export function isPdfDocument(
  filename?: string | null,
  mimeType?: string | null
): boolean {
  if (mimeType && mimeType.trim().toLowerCase() === "application/pdf") {
    return true;
  }
  if (filename && filename.trim().toLowerCase().endsWith(".pdf")) {
    return true;
  }
  return false;
}

export function getDocumentStatusDescription(
  lifecycleStatus: DocumentLifecycleStatus,
  ragStatus: DocumentRagStatus
): string {
  if (lifecycleStatus === "ARCHIVED" || ragStatus === "DISABLED") {
    return "Đã ngừng sử dụng và lưu trữ lịch sử; không còn phục vụ Chatbot AI hay cho tải tệp.";
  }
  if (lifecycleStatus === "ACTIVE" && ragStatus === "READY") {
    return "Đã hoàn tất xử lý và đang dùng làm nguồn tri thức cho Chatbot AI.";
  }
  if (lifecycleStatus === "DRAFT" && ragStatus === "PROCESSING") {
    return "Yêu cầu thêm đã được duyệt; hệ thống đang trích xuất và lập chỉ mục, chưa dùng cho Chatbot.";
  }
  if (lifecycleStatus === "DRAFT" && ragStatus === "FAILED") {
    return "Quá trình trích xuất hoặc nạp tri thức gặp lỗi; cần Quản trị viên xử lý lại.";
  }
  return "Bản nháp chưa đưa vào kho tri thức của Chatbot AI.";
}

/**
 * Badge 5 trạng thái vận hành hợp nhất khớp chuẩn Enterprise.
 */
export function DocumentUnifiedStatusBadge({
  lifecycleStatus,
  ragStatus,
  tooltip,
}: {
  lifecycleStatus: DocumentLifecycleStatus;
  ragStatus: DocumentRagStatus;
  tooltip?: string;
}) {
  if (lifecycleStatus === "ARCHIVED" || ragStatus === "DISABLED") {
    return (
      <span
        title={tooltip}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#64748B] whitespace-nowrap"
      >
        <Archive className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
        <span>Đã lưu trữ</span>
      </span>
    );
  }

  if (lifecycleStatus === "ACTIVE" && ragStatus === "READY") {
    return (
      <span
        title={tooltip}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#047857] whitespace-nowrap"
      >
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#10B981]" aria-hidden="true" />
        <span>Đang sử dụng</span>
      </span>
    );
  }

  if (lifecycleStatus === "DRAFT" && ragStatus === "PROCESSING") {
    return (
      <span
        title={tooltip}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#0E4DA4] whitespace-nowrap"
      >
        <Loader2 className="h-3.5 w-3.5 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
        <span>Đang xử lý</span>
      </span>
    );
  }

  if (lifecycleStatus === "DRAFT" && ragStatus === "FAILED") {
    return (
      <span
        title={tooltip}
        className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#FEF2F2] px-2 py-0.5 text-[12px] font-medium text-[#B91C1C] whitespace-nowrap"
      >
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Lỗi xử lý</span>
      </span>
    );
  }

  if (lifecycleStatus === "DRAFT" && ragStatus === "NOT_INDEXED") {
    return (
      <span
        title={tooltip}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#475569] whitespace-nowrap"
      >
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#94A3B8]" aria-hidden="true" />
        <span>Bản nháp</span>
      </span>
    );
  }

  return (
    <span
      title={tooltip}
      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#64748B] whitespace-nowrap"
    >
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Chưa sẵn sàng</span>
    </span>
  );
}

export function DocumentLifecycleBadge({
  status,
}: {
  status: DocumentLifecycleStatus;
}) {
  switch (status) {
    case "ACTIVE":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] bg-[var(--status-active-bg)] px-2 py-0.5 text-[12px] font-semibold text-[var(--status-active-fg)] whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Hoạt động</span>
        </span>
      );
    case "DRAFT":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] bg-[var(--status-draft-bg)] px-2 py-0.5 text-[12px] font-semibold text-[var(--status-draft-fg)] whitespace-nowrap">
          <FileClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Bản nháp</span>
        </span>
      );
    case "ARCHIVED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] bg-[var(--status-archived-bg)] px-2 py-0.5 text-[12px] font-semibold text-[var(--status-archived-fg)] whitespace-nowrap">
          <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Lưu trữ</span>
        </span>
      );
  }
}

export function DocumentProcessingBadge({
  lifecycleStatus,
  ragStatus,
}: {
  lifecycleStatus: DocumentLifecycleStatus;
  ragStatus: DocumentRagStatus;
}) {
  const info = getDocumentProcessingInfo(lifecycleStatus, ragStatus);

  switch (info.code) {
    case "READY":
      return (
        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--status-active-fg)] whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{info.label}</span>
        </span>
      );
    case "PROCESSING":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] bg-[var(--status-processing-bg)] px-2 py-0.5 text-[12px] font-semibold text-[var(--status-processing-fg)] whitespace-nowrap">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
          <span>{info.label}</span>
        </span>
      );
    case "FAILED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] bg-[var(--status-error-bg)] px-2 py-0.5 text-[12px] font-semibold text-[var(--status-error-fg)] whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{info.label}</span>
        </span>
      );
    case "STOPPED":
      return (
        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--status-archived-fg)] whitespace-nowrap">
          <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{info.label}</span>
        </span>
      );
    case "UNCONFIRMED":
      return (
        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ink-subtle)] whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{info.label}</span>
        </span>
      );
    case "NOT_INDEXED":
    default:
      return (
        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ink-subtle)] whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{info.label}</span>
        </span>
      );
  }
}

export function DocumentRequestStatusBadge({
  status,
}: {
  status: DocumentRequestStatus;
}) {
  switch (status) {
    case "PENDING":
      return (
        <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#EFF6FF] px-2 py-0.5 text-[12px] font-medium text-[#0E4DA4] whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Chờ duyệt</span>
        </span>
      );
    case "APPROVED":
      return (
        <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#047857] whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Đã duyệt</span>
        </span>
      );
    case "REJECTED":
      return (
        <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#FEF2F2] px-2 py-0.5 text-[12px] font-medium text-[#B91C1C] whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Bị từ chối</span>
        </span>
      );
  }
}

export function DocumentRequestTypeBadge({
  type,
}: {
  type: DocumentRequestType;
}) {
  switch (type) {
    case "ADD":
      return (
        <span className="inline-flex items-center rounded-[5px] bg-[#F1F5F9] px-2 py-0.5 text-[12px] font-medium text-[#475569] whitespace-nowrap">
          Thêm mới
        </span>
      );
    case "UPDATE":
      return (
        <span className="inline-flex items-center rounded-[5px] bg-[#F1F5F9] px-2 py-0.5 text-[12px] font-medium text-[#475569] whitespace-nowrap">
          Cập nhật
        </span>
      );
    case "DELETE":
      return (
        <span className="inline-flex items-center rounded-[5px] bg-[#FFF7ED] px-2 py-0.5 text-[12px] font-medium text-[#9A3412] whitespace-nowrap">
          Ngừng sử dụng
        </span>
      );
  }
}
