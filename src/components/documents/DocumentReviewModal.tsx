import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  Check,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  X,
} from "@/components/icons/hugeicons";
import { PdfHighlightViewer } from "@/components/chatbot/PdfHighlightViewer";
import { ApiClientError } from "@/lib/api/api-error";
import { documentService } from "@/services/document.service";
import type { AiCitationResponse } from "@/types/chatbot";
import type {
  DocumentItem,
  DocumentRagRequestResponse,
} from "@/types/document";
import {
  normalizeDocumentDescription,
  validateDocumentDescription,
} from "@/validations/document.validation";
import {
  DocumentRequestStatusBadge,
  DocumentRequestTypeBadge,
  DocumentUnifiedStatusBadge,
  formatDateTimeVi,
  formatFileSizeCompact,
  isPdfDocument,
} from "./DocumentStatusBadges";
import {
  DOC_BTN_MODAL_DANGER,
  DOC_BTN_MODAL_PRIMARY,
  DOC_BTN_MODAL_REJECT_OUTLINE,
  DOC_BTN_MODAL_SECONDARY,
  DOC_MODAL_TEXTAREA,
} from "./documentTableStyles";

export interface DocumentReviewModalProps {
  open: boolean;
  request: DocumentRagRequestResponse | null;
  document: DocumentItem | null;
  isDocumentLoading: boolean;
  documentLoadError: string | null;
  onRetryLoadDocument: () => void;
  onClose: () => void;
  onRequestDiscontinuation?: () => void;
  onApprove?: (request: DocumentRagRequestResponse) => Promise<void> | void;
  onReject?: (
    request: DocumentRagRequestResponse,
    reason: string
  ) => Promise<void> | void;
  onReviewConflict?: () => Promise<void> | void;
  lockProcessingAndFailedContent?: boolean;
  onAccessForbidden?: () => Promise<void> | void;
  submittingAction?: "APPROVE" | "REJECT" | null;
  decisionError?: string | null;
  onClearDecisionError?: () => void;
}

interface PreviewLoadState {
  key: string;
  pdfBytes: Uint8Array | null;
  markdownContent: string | null;
  error: string | null;
}

const EMPTY_HIT_CHUNKS: AiCitationResponse[] = [];

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mt-3 mb-1.5 text-base font-bold text-[#0F172A] first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-3 mb-1.5 text-sm font-bold text-[#0F172A] first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-2.5 mb-1 text-sm font-semibold text-[#0F172A] first:mt-0">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="mb-2 leading-relaxed text-[#1E293B] last:mb-0">
      {children}
    </p>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-[#0F172A]">{children}</strong>
  ),
  ul: ({ children }) => (
    <ul className="mb-2 list-disc space-y-1 pl-5 text-[#1E293B] last:mb-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5 text-[#1E293B] last:mb-0">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto rounded-[6px] border border-[#E2E8F0] bg-white">
      <table className="w-full border-collapse text-left text-xs">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[#F8FAFC] text-[#0F172A]">{children}</thead>
  ),
  th: ({ children }) => (
    <th className="border-b border-[#E2E8F0] px-3 py-2 font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-[#F1F5F9] px-3 py-2 text-[#334155]">
      {children}
    </td>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-[#93C5FD] bg-[#F8FAFC] py-1 pl-3 pr-2 text-xs text-[#475569]">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre className="scrollbar-navy my-2 overflow-x-auto rounded-[6px] bg-[#0F172A] p-3 text-xs text-[#F8FAFC]">
      {children}
    </pre>
  ),
  hr: () => <hr className="my-3 border-[#E2E8F0]" />,
};

function mapPreviewErrorMessage(err: unknown, isPdf: boolean): string {
  if (err instanceof ApiClientError) {
    if (err.status === 404) {
      return isPdf
        ? "Không tìm thấy tệp PDF trên máy chủ."
        : "Chưa tìm thấy nội dung trích xuất của tài liệu.";
    }
    if (err.status === 409) {
      return "Yêu cầu hoặc tài liệu đã thay đổi trạng thái. Vui lòng làm mới dữ liệu.";
    }
    if (err.status === 403) {
      return "Bạn không có quyền xem nội dung tài liệu này.";
    }
    if (err.status === 503) {
      return "Dịch vụ lưu trữ tài liệu tạm thời không khả dụng.";
    }
    return (
      err.message ||
      (isPdf
        ? "Không thể tải tệp PDF từ máy chủ."
        : "Không thể tải nội dung tài liệu từ máy chủ.")
    );
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return isPdf
    ? "Không thể tải tệp PDF từ máy chủ."
    : "Không thể tải nội dung tài liệu từ máy chủ.";
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selectors = [
    "a[href]",
    "button:not([disabled])",
    "textarea:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
  ].join(",");

  return Array.from(container.querySelectorAll<HTMLElement>(selectors)).filter(
    (el) => !el.hasAttribute("disabled") && el.getClientRects().length > 0
  );
}

export function DocumentReviewModal(props: DocumentReviewModalProps) {
  if (!props.open || typeof document === "undefined") return null;

  const modalKey =
    props.request?.id ?? props.document?.documentId ?? "document-review-modal";

  return <DocumentReviewModalContent key={modalKey} {...props} />;
}

function DocumentReviewModalContent({
  request,
  document: doc,
  isDocumentLoading,
  documentLoadError,
  onRetryLoadDocument,
  onClose,
  onRequestDiscontinuation,
  onApprove,
  onReject,
  onReviewConflict,
  lockProcessingAndFailedContent = false,
  onAccessForbidden,
  submittingAction = null,
  decisionError = null,
  onClearDecisionError,
}: DocumentReviewModalProps) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const backButtonRef = useRef<HTMLButtonElement | null>(null);
  const rejectTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const downloadControllerRef = useRef<AbortController | null>(null);
  const reviewFileControllerRef = useRef<AbortController | null>(null);
  const onReviewConflictRef = useRef(onReviewConflict);
  const onAccessForbiddenRef = useRef(onAccessForbidden);
  const activeObjectUrlsRef = useRef<Set<string>>(new Set());
  const revokeTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    onReviewConflictRef.current = onReviewConflict;
    onAccessForbiddenRef.current = onAccessForbidden;
  });

  const isDeleteRequest = Boolean(
    request && request.status === "PENDING" && request.requestType === "DELETE"
  );

  const [mobilePane, setMobilePane] = useState<"CONTENT" | "INFO">(
    isDeleteRequest ? "INFO" : "CONTENT"
  );
  const [previewRetryCount, setPreviewRetryCount] = useState(0);
  const [loadState, setLoadState] = useState<PreviewLoadState | null>(null);
  const [pdfRenderState, setPdfRenderState] = useState<{
    key: string;
    isRendering: boolean;
    renderError: string | null;
  } | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [isDownloadingReviewFile, setIsDownloadingReviewFile] = useState(false);
  const [reviewFileError, setReviewFileError] = useState<string | null>(null);
  const [hasDownloadedReviewFile, setHasDownloadedReviewFile] = useState(false);
  const [hasConfirmedPdfReview, setHasConfirmedPdfReview] = useState(false);
  const [hasConfirmedDocxReview, setHasConfirmedDocxReview] = useState(false);

  const [isRejectFormOpen, setIsRejectFormOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [localRejectError, setLocalRejectError] = useState<string | null>(null);

  const isSubmitting = Boolean(submittingAction);
  const canReviewDecision = Boolean(
    request && request.status === "PENDING" && onApprove && onReject
  );
  const isPendingAddReview = Boolean(
    canReviewDecision && request?.requestType === "ADD"
  );
  const isPendingDeleteReview = Boolean(
    canReviewDecision && request?.requestType === "DELETE"
  );

  const isEligibleForAdd = Boolean(
    doc &&
      doc.lifecycleStatus === "DRAFT" &&
      doc.ragStatus === "NOT_INDEXED"
  );
  const isEligibleForDelete = Boolean(
    doc &&
      doc.lifecycleStatus === "ACTIVE" &&
      doc.ragStatus === "READY"
  );

  const isPdf = useMemo(
    () =>
      doc ? isPdfDocument(doc.originalFilename, doc.mimeType) : false,
    [doc]
  );

  const isEligiblePendingAddReview = Boolean(
    isPendingAddReview && isEligibleForAdd
  );
  const invalidDescription =
    isEligiblePendingAddReview && Boolean(validateDocumentDescription(doc?.description));
  const isPdfPendingReview = Boolean(isPdf && isEligiblePendingAddReview);
  const isDocxPendingReview = Boolean(!isPdf && isEligiblePendingAddReview);
  const isArchivedDoc = doc?.lifecycleStatus === "ARCHIVED";
  const isStatusOnlyDoc = Boolean(
    lockProcessingAndFailedContent &&
      doc &&
      doc.lifecycleStatus === "DRAFT" &&
      (doc.ragStatus === "PROCESSING" || doc.ragStatus === "FAILED")
  );
  const shouldFetchContent = Boolean(
    doc &&
      !isArchivedDoc &&
      !isStatusOnlyDoc &&
      (isPdf || doc.ragStatus === "READY")
  );

  const reviewRequestId = request?.id ?? null;
  const previewTargetKey = doc
    ? `${doc.documentId}:${doc.ragStatus}:${isPdf ? "pdf" : "docx"}:${isPdfPendingReview ? `review-${reviewRequestId ?? "none"}` : "view"}:${previewRetryCount}`
    : null;

  const isPreviewLoading = Boolean(
    shouldFetchContent && previewTargetKey && loadState?.key !== previewTargetKey
  );
  const activePdfBytes =
    previewTargetKey && loadState?.key === previewTargetKey
      ? loadState.pdfBytes
      : null;
  const activeMarkdownContent =
    previewTargetKey && loadState?.key === previewTargetKey
      ? loadState.markdownContent
      : null;
  const activePreviewError =
    previewTargetKey && loadState?.key === previewTargetKey
      ? loadState.error
      : null;

  const handlePdfRenderStateChange = useCallback(
    (state: { isRendering: boolean; renderError: string | null }) => {
      if (!previewTargetKey) return;
      if (state.isRendering || state.renderError) setHasConfirmedPdfReview(false);
      setPdfRenderState((prev) => {
        if (
          prev &&
          prev.key === previewTargetKey &&
          prev.isRendering === state.isRendering &&
          prev.renderError === state.renderError
        ) {
          return prev;
        }
        return {
          key: previewTargetKey,
          isRendering: state.isRendering,
          renderError: state.renderError,
        };
      });
    },
    [previewTargetKey]
  );

  const isPdfPreviewReady = Boolean(
    isPdf &&
      previewTargetKey &&
      !isPreviewLoading &&
      !activePreviewError &&
      activePdfBytes &&
      pdfRenderState?.key === previewTargetKey &&
      !pdfRenderState.isRendering &&
      !pdfRenderState.renderError
  );

  const isDocxReviewReady = Boolean(
    isDocxPendingReview &&
      hasDownloadedReviewFile &&
      hasConfirmedDocxReview &&
      !isDownloadingReviewFile &&
      !reviewFileError
  );

  const isPreviewReadyForApproval = isPendingDeleteReview
    ? isEligibleForDelete
    : !isEligibleForAdd
      ? false
      : isPdf
        ? isPdfPreviewReady && hasConfirmedPdfReview
        : isDocxReviewReady;

  const handleRequestClose = useCallback(() => {
    if (isSubmitting) return;
    onClose();
  }, [isSubmitting, onClose]);

  useEffect(() => {
    const winDoc = window.document;
    previousFocusRef.current = winDoc.activeElement as HTMLElement | null;
    const prevOverflow = winDoc.body.style.overflow;
    winDoc.body.style.overflow = "hidden";

    const focusFrame = window.requestAnimationFrame(() => {
      backButtonRef.current?.focus();
    });

    const objectUrls = activeObjectUrlsRef.current;
    const revokeTimers = revokeTimersRef.current;

    return () => {
      window.cancelAnimationFrame(focusFrame);
      winDoc.body.style.overflow = prevOverflow;
      downloadControllerRef.current?.abort();
      reviewFileControllerRef.current?.abort();

      for (const timerId of revokeTimers) {
        window.clearTimeout(timerId);
      }
      revokeTimers.clear();

      for (const url of objectUrls) {
        URL.revokeObjectURL(url);
      }
      objectUrls.clear();

      const prevEl = previousFocusRef.current;
      if (prevEl && typeof prevEl.focus === "function" && prevEl.isConnected) {
        prevEl.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (isSubmitting) return;
        if (isRejectFormOpen) {
          setIsRejectFormOpen(false);
          setLocalRejectError(null);
          onClearDecisionError?.();
          return;
        }
        handleRequestClose();
        return;
      }

      if (event.key === "Tab" && modalRef.current) {
        const focusables = getFocusableElements(modalRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = window.document.activeElement;

        if (event.shiftKey) {
          if (activeEl === first || !modalRef.current.contains(activeEl)) {
            event.preventDefault();
            last.focus();
          }
        } else if (activeEl === last || !modalRef.current.contains(activeEl)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    handleRequestClose,
    isRejectFormOpen,
    isSubmitting,
    onClearDecisionError,
  ]);

  const previewDocumentId = doc?.documentId;
  useEffect(() => {
    if (!shouldFetchContent || !previewDocumentId || !previewTargetKey) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    const loadPreview = async () => {
      try {
        if (isPdf) {
          const res =
            isPdfPendingReview && reviewRequestId
              ? await documentService.getReviewFile(reviewRequestId, {
                  signal: controller.signal,
                })
              : await documentService.previewDocument(previewDocumentId, {
                  signal: controller.signal,
                });
          const buffer = await res.blob.arrayBuffer();
          if (cancelled || controller.signal.aborted) return;

          setLoadState({
            key: previewTargetKey,
            pdfBytes: new Uint8Array(buffer),
            markdownContent: null,
            error: null,
          });
        } else {
          const res = await documentService.getDocumentContent(
            previewDocumentId,
            {
              signal: controller.signal,
            }
          );
          if (cancelled || controller.signal.aborted) return;

          setLoadState({
            key: previewTargetKey,
            pdfBytes: null,
            markdownContent: res.markdownContent ?? "",
            error: null,
          });
        }
      } catch (err: unknown) {
        if (cancelled || controller.signal.aborted) return;
        if (
          err instanceof ApiClientError &&
          err.status === 409 &&
          isPdfPendingReview &&
          onReviewConflictRef.current
        ) {
          await onReviewConflictRef.current();
          return;
        }
        if (err instanceof ApiClientError && err.status === 403) {
          documentService.evictDocumentPreviewCache(previewDocumentId);
          setLoadState({
            key: previewTargetKey,
            pdfBytes: null,
            markdownContent: null,
            error: "Tài liệu hiện không cho phép xem nội dung ở trạng thái này.",
          });
          void onAccessForbiddenRef.current?.();
          return;
        }
        setLoadState({
          key: previewTargetKey,
          pdfBytes: null,
          markdownContent: null,
          error: mapPreviewErrorMessage(err, isPdf),
        });
      }
    };

    void loadPreview();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    previewDocumentId,
    isPdf,
    isPdfPendingReview,
    previewTargetKey,
    reviewRequestId,
    shouldFetchContent,
  ]);

  const triggerBrowserDownload = (blob: Blob, preferredFilename: string) => {
    if (
      typeof window === "undefined" ||
      typeof URL.createObjectURL !== "function"
    ) {
      return;
    }

    const url = URL.createObjectURL(blob);
    activeObjectUrlsRef.current.add(url);

    const link = window.document.createElement("a");
    link.href = url;
    link.download = preferredFilename;
    window.document.body.appendChild(link);
    link.click();
    link.remove();

    const timerId = window.setTimeout(() => {
      URL.revokeObjectURL(url);
      activeObjectUrlsRef.current.delete(url);
      revokeTimersRef.current.delete(timerId);
    }, 1000);
    revokeTimersRef.current.add(timerId);
  };

  const handleDownloadOriginal = async () => {
    if (
      !doc ||
      isDownloading ||
      !doc.allowDownload ||
      doc.lifecycleStatus === "ARCHIVED" ||
      isStatusOnlyDoc
    ) {
      return;
    }

    downloadControllerRef.current?.abort();
    const controller = new AbortController();
    downloadControllerRef.current = controller;

    setIsDownloading(true);
    setDownloadError(null);

    try {
      const { blob, filename } = await documentService.downloadDocument(
        doc.documentId,
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;

      triggerBrowserDownload(
        blob,
        filename || doc.originalFilename || doc.title
      );
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiClientError) {
        if (err.status === 403) {
          documentService.evictDocumentPreviewCache(doc.documentId);
          setDownloadError(
            "Không thể tải tệp gốc: tài liệu không cho phép tải hoặc trạng thái đã thay đổi."
          );
          void onAccessForbiddenRef.current?.();
        } else if (err.status === 404) {
          setDownloadError("Không tìm thấy tệp gốc trên máy chủ.");
        } else {
          setDownloadError(err.message || "Không thể tải tệp gốc.");
        }
      } else {
        setDownloadError("Không thể tải tệp gốc. Vui lòng thử lại.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsDownloading(false);
      }
    }
  };

  const handleDownloadReviewFile = async () => {
    if (
      !request ||
      !doc ||
      !isEligiblePendingAddReview ||
      isDownloadingReviewFile ||
      isSubmitting
    ) {
      return;
    }

    reviewFileControllerRef.current?.abort();
    const controller = new AbortController();
    reviewFileControllerRef.current = controller;

    setIsDownloadingReviewFile(true);
    setReviewFileError(null);

    try {
      const { blob, filename } = await documentService.getReviewFile(
        request.id,
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      if (!blob || blob.size === 0) {
        throw new Error("Không nhận được dữ liệu tệp kiểm tra hợp lệ.");
      }

      triggerBrowserDownload(
        blob,
        filename || doc.originalFilename || doc.title
      );
      setHasDownloadedReviewFile(true);
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      setHasDownloadedReviewFile(false);
      setHasConfirmedDocxReview(false);

      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          if (onReviewConflictRef.current) {
            await onReviewConflictRef.current();
            return;
          }
          setReviewFileError(
            "Yêu cầu hoặc tài liệu đã thay đổi trạng thái. Vui lòng làm mới dữ liệu."
          );
        } else if (err.status === 403) {
          setReviewFileError(
            "Bạn không có quyền quản trị viên để tải tệp kiểm tra."
          );
        } else if (err.status === 404) {
          setReviewFileError(
            "Không tìm thấy yêu cầu xét duyệt trên máy chủ."
          );
        } else if (err.status === 503) {
          setReviewFileError(
            "Dịch vụ lưu trữ tài liệu tạm thời không khả dụng. Vui lòng thử lại."
          );
        } else {
          setReviewFileError(
            err.message || "Không thể tải tệp kiểm tra. Vui lòng thử lại."
          );
        }
      } else {
        setReviewFileError("Không thể tải tệp kiểm tra. Vui lòng thử lại.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsDownloadingReviewFile(false);
      }
    }
  };

  const handleOpenRejectForm = () => {
    if (isSubmitting) return;
    setLocalRejectError(null);
    onClearDecisionError?.();
    setMobilePane("INFO");
    setIsRejectFormOpen(true);
  };

  useEffect(() => {
    if (isRejectFormOpen) {
      window.requestAnimationFrame(() => {
        rejectTextareaRef.current?.focus();
      });
    }
  }, [isRejectFormOpen]);

  const handleRejectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!request || !onReject || isSubmitting) return;

    const cleanReason = rejectionReason.trim();
    if (!cleanReason) {
      setLocalRejectError("Vui lòng nhập lý do từ chối.");
      rejectTextareaRef.current?.focus();
      return;
    }

    setLocalRejectError(null);
    await onReject(request, cleanReason);
  };

  const canShowReviewDownloadButton = Boolean(
    doc && (isPdfPendingReview || isDocxPendingReview)
  );
  const canShowDownloadButton = Boolean(
    doc &&
      !isEligiblePendingAddReview &&
      !isArchivedDoc &&
      !isStatusOnlyDoc &&
      doc.allowDownload
  );

  const canApprove = Boolean(
    canReviewDecision &&
      !isSubmitting &&
      !isDocumentLoading &&
      !documentLoadError &&
      doc &&
      ((isPendingAddReview &&
        isEligibleForAdd &&
        !invalidDescription &&
        isPreviewReadyForApproval) ||
        (isPendingDeleteReview && isEligibleForDelete))
  );
  const activeRejectError = localRejectError || decisionError;

  const handleApproveClick = () => {
    if (!canApprove || !request || !onApprove) return;
    void onApprove(request);
  };

  const approvalConsequenceNote = (() => {
    if (isPendingDeleteReview) {
      return null;
    }
    if (!doc || isDocumentLoading) {
      return "Đang tải thông tin tài liệu trước khi xét duyệt.";
    }
    if (documentLoadError) {
      return "Chưa thể phê duyệt vì chưa tải được thông tin tài liệu.";
    }
    if (!isEligibleForAdd) {
      return "Chỉ tài liệu Bản nháp chưa xử lý mới có thể phê duyệt yêu cầu thêm mới.";
    }
    if (invalidDescription) {
      const reason = normalizeDocumentDescription(doc.description)
        ? "Mô tả vượt quá 2.000 ký tự."
        : "Tài liệu chưa có mô tả.";
      return `${reason} Cần từ chối kèm lý do để Tư vấn viên cập nhật.`;
    }
    if (isPdf) {
      if (!isPdfPreviewReady) {
        return activePreviewError || pdfRenderState?.renderError
          ? "Không thể phê duyệt khi tệp PDF chưa mở được. Hãy thử tải lại hoặc từ chối kèm lý do."
          : "Đang mở tệp PDF để kiểm tra.";
      }
    } else if (!hasDownloadedReviewFile) {
      return reviewFileError
        ? "Không thể phê duyệt khi tải tệp Word kiểm tra bị lỗi."
        : "Bước 1: Tải tệp Word về kiểm tra. Bước 2: Tích xác nhận đã kiểm tra để bật Phê duyệt.";
    } else if (!hasConfirmedDocxReview) {
      return "Tích xác nhận đã kiểm tra nội dung tệp Word để bật nút Phê duyệt.";
    }
    return "Sau khi duyệt, hệ thống sẽ xử lý tài liệu. Chatbot chỉ sử dụng tài liệu khi xử lý thành công.";
  })();

  const pdfConfirmation = isPdfPendingReview && !isRejectFormOpen && !invalidDescription && (
    <label className="mb-3 flex items-center gap-2 text-[13px] font-medium text-[var(--ink-950)]">
      <input
        type="checkbox"
        checked={hasConfirmedPdfReview}
        disabled={!isPdfPreviewReady || isSubmitting}
        onChange={(event) => setHasConfirmedPdfReview(event.target.checked)}
        className="size-4 shrink-0 accent-[var(--ink-950)]"
      />
      Tôi đã kiểm tra nội dung tệp PDF
    </label>
  );

  const topTitleFilename = doc?.originalFilename || request?.documentTitle || "Tài liệu";
  const topTitleDoc = doc?.title || request?.documentTitle || "Xem tài liệu";

  return createPortal(
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-workspace-title"
      className="fixed inset-0 z-50 flex flex-col bg-white text-[#0F172A]"
    >
      {/* Thanh đầu toàn màn hình */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            ref={backButtonRef}
            type="button"
            disabled={isSubmitting}
            onClick={handleRequestClose}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-2.5 text-[13px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{canReviewDecision ? "Chờ xét duyệt" : "Quay lại"}</span>
          </button>

          <div className="min-w-0">
            <p
              id="review-workspace-title"
              title={topTitleFilename}
              className="truncate font-mono text-[13px] font-semibold text-[#0F172A]"
            >
              {topTitleFilename}
            </p>
            {doc && (
              <p className="text-[11.5px] text-[#64748B] tabular-nums">
                {formatFileSizeCompact(doc.sizeBytes)}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {canShowReviewDownloadButton ? (
            <button
              type="button"
              disabled={isDownloadingReviewFile || isSubmitting}
              onClick={() => void handleDownloadReviewFile()}
              title={
                doc && !doc.allowDownload
                  ? "Tệp gốc dùng để Quản trị viên kiểm tra trước khi duyệt; sinh viên không được tải."
                  : undefined
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              {isDownloadingReviewFile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 text-[#64748B]" />
              )}
              <span className="hidden sm:inline">
                {hasDownloadedReviewFile ? "Tải lại tệp kiểm tra" : "Tải tệp kiểm tra"}
              </span>
              <span className="sm:hidden">Tải tệp</span>
            </button>
          ) : (
            canShowDownloadButton && (
              <button
                type="button"
                disabled={isDownloading || isSubmitting}
                onClick={() => void handleDownloadOriginal()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                {isDownloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-[#64748B]" />
                )}
                <span className="hidden sm:inline">Tải tệp gốc</span>
                <span className="sm:hidden">Tải tệp</span>
              </button>
            )
          )}
        </div>
      </header>

      {(downloadError || (isPdfPendingReview && reviewFileError)) && (
        <div
          role="alert"
          className="shrink-0 border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-[12.5px] text-[#B91C1C] sm:px-5"
        >
          {isPdfPendingReview && reviewFileError ? reviewFileError : downloadError}
        </div>
      )}

      {/* Chuyển pane trên mobile (< lg) mà không unmount PDF viewer */}
      <div className="flex shrink-0 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane("CONTENT")}
          className={`relative px-3 py-2.5 text-[13px] font-semibold cursor-pointer ${
            mobilePane === "CONTENT" ? "text-[#0E4DA4]" : "text-[#64748B]"
          }`}
        >
          <span>Nội dung</span>
          {mobilePane === "CONTENT" && (
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0E4DA4]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("INFO")}
          className={`relative px-3 py-2.5 text-[13px] font-semibold cursor-pointer ${
            mobilePane === "INFO" ? "text-[#0E4DA4]" : "text-[#64748B]"
          }`}
        >
          <span>{request ? "Thông tin yêu cầu" : "Thông tin tài liệu"}</span>
          {mobilePane === "INFO" && (
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0E4DA4]" />
          )}
        </button>
      </div>

      {/* Thân chia 2 cột desktop (~72% trái nội dung, ~28% phải quyết định) */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {/* Cột trái: Nội dung tài liệu */}
        <section
          aria-label="Nội dung tài liệu"
          className={`min-h-0 flex-1 flex-col bg-[#F8FAFC] lg:flex lg:overflow-hidden ${
            mobilePane === "CONTENT" ? "flex" : "hidden"
          }`}
        >
          {isDocumentLoading && !doc ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-[13px] text-[#64748B]">
              <Loader2 className="h-5 w-5 animate-spin text-[#0E4DA4]" />
              <span>Đang tải thông tin tài liệu…</span>
            </div>
          ) : !doc ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="max-w-md rounded-[8px] border border-[#E2E8F0] bg-white p-5 text-center text-[13px] text-[#475569]">
                <AlertCircle className="mx-auto h-6 w-6 text-[#B91C1C]" />
                <p className="mt-2 font-semibold text-[#0F172A]">
                  Chưa thể mở nội dung tài liệu
                </p>
                <p className="mt-1 leading-relaxed">
                  {documentLoadError ||
                    "Không tìm thấy dữ liệu tài liệu để xác định định dạng tệp."}
                </p>
                <button
                  type="button"
                  disabled={isDocumentLoading || isSubmitting}
                  onClick={onRetryLoadDocument}
                  className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-[12.5px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Thử lại</span>
                </button>
              </div>
            </div>
          ) : isArchivedDoc ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="max-w-md rounded-[8px] border border-[#E2E8F0] bg-white p-5 text-center">
                <FileText className="mx-auto h-7 w-7 text-[#64748B]" />
                <h4 className="mt-2.5 text-[14px] font-semibold text-[#0F172A]">
                  Tài liệu đã lưu trữ
                </h4>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#64748B]">
                  Tài liệu này đã ngừng sử dụng nên hệ thống khóa thao tác mở nội dung và tải tệp gốc.
                </p>
              </div>
            </div>
          ) : isStatusOnlyDoc ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="max-w-md rounded-[8px] border border-[#E2E8F0] bg-white p-5 text-center">
                <FileText className="mx-auto h-7 w-7 text-[#64748B]" />
                <h4 className="mt-2.5 text-[14px] font-semibold text-[#0F172A]">
                  {doc.ragStatus === "PROCESSING"
                    ? "Tài liệu đang được xử lý"
                    : "Tài liệu gặp lỗi xử lý"}
                </h4>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#64748B]">
                  {doc.ragStatus === "PROCESSING"
                    ? "Trong trạng thái Đang xử lý, Tư vấn viên chỉ theo dõi trạng thái và thông tin tài liệu."
                    : "Trong trạng thái Lỗi xử lý, Tư vấn viên chỉ theo dõi trạng thái chờ Quản trị viên xử lý lại."}
                </p>
              </div>
            </div>
          ) : isPdf ? (
            isPreviewLoading ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-[13px] text-[#64748B]">
                <Loader2 className="h-5 w-5 animate-spin text-[#0E4DA4]" />
                <span>Đang tải tệp PDF gốc…</span>
              </div>
            ) : activePreviewError ? (
              <div className="flex flex-1 items-center justify-center p-6">
                <div
                  role="alert"
                  className="max-w-md rounded-[8px] border border-[#FECACA] bg-white p-5 text-center text-[13px]"
                >
                  <AlertCircle className="mx-auto h-6 w-6 text-[#B91C1C]" />
                  <p className="mt-2 font-semibold text-[#0F172A]">
                    Không thể hiển thị tệp PDF
                  </p>
                  <p className="mt-1 text-[#B91C1C]">{activePreviewError}</p>
                  {isPendingAddReview && (
                    <p className="mt-2 text-[12px] text-[#64748B]">
                      Chưa thể phê duyệt khi chưa xem được nội dung PDF. Bạn có thể thử tải lại hoặc từ chối kèm lý do.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewRetryCount((c) => c + 1)}
                    className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#FECACA] bg-white px-3 text-[12.5px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Thử lại</span>
                  </button>
                </div>
              </div>
            ) : activePdfBytes ? (
              <div className="min-h-0 flex-1 overflow-hidden">
                <PdfHighlightViewer
                  key={previewTargetKey ?? doc.documentId}
                  pdfBytes={activePdfBytes}
                  hitChunks={EMPTY_HIT_CHUNKS}
                  layoutVariant="document"
                  onRenderStateChange={handlePdfRenderStateChange}
                  onRetry={() => setPreviewRetryCount((c) => c + 1)}
                />
              </div>
            ) : null
          ) : isDocxPendingReview ? (
            <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
              <div className="w-full max-w-lg rounded-[8px] border border-[#E2E8F0] bg-white p-6">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-[#EFF6FF] text-[#0E4DA4]">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div>
                    <h4 className="font-display text-[16px] font-bold text-[#0F172A]">
                      Kiểm tra tệp Word (.docx) trước khi duyệt
                    </h4>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#64748B]">
                      Trình duyệt chưa hiển thị trực tiếp định dạng DOCX. Hãy thực hiện lần lượt hai bước dưới đây để bật nút Phê duyệt.
                    </p>
                  </div>
                </div>

                {reviewFileError && (
                  <div
                    role="alert"
                    className="mt-4 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12.5px] text-[#B91C1C]"
                  >
                    {reviewFileError}
                  </div>
                )}

                <div className="mt-5 space-y-3">
                  {/* Bước 1 */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#0F172A]">
                        1. Tải tệp kiểm tra về máy
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-[#64748B]">
                        {doc.originalFilename} · {formatFileSizeCompact(doc.sizeBytes)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isDownloadingReviewFile || isSubmitting}
                      onClick={() => void handleDownloadReviewFile()}
                      className={
                        hasDownloadedReviewFile
                          ? DOC_BTN_MODAL_SECONDARY
                          : DOC_BTN_MODAL_PRIMARY
                      }
                    >
                      {isDownloadingReviewFile ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {hasDownloadedReviewFile ? "Tải lại tệp" : "Tải tệp kiểm tra"}
                      </span>
                    </button>
                  </div>

                  {/* Bước 2 */}
                  <label
                    htmlFor="confirm-docx-content-reviewed"
                    className={`flex items-start gap-3 rounded-[6px] border p-3.5 text-[13px] transition-colors ${
                      !invalidDescription &&
                      hasDownloadedReviewFile &&
                      !isDownloadingReviewFile &&
                      !isSubmitting
                        ? "cursor-pointer border-[#0E4DA4]/40 bg-white text-[#0F172A]"
                        : "cursor-not-allowed border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]"
                    }`}
                  >
                    <input
                      id="confirm-docx-content-reviewed"
                      type="checkbox"
                      checked={hasConfirmedDocxReview}
                      disabled={
                        invalidDescription ||
                        !hasDownloadedReviewFile ||
                        isDownloadingReviewFile ||
                        isSubmitting
                      }
                      onChange={(e) =>
                        setHasConfirmedDocxReview(e.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#0E4DA4] disabled:cursor-not-allowed"
                    />
                    <span className="leading-relaxed">
                      <span className="block font-semibold">
                        2. Tôi đã mở và kiểm tra nội dung tệp Word này
                      </span>
                      <span className="mt-0.5 block text-[12px] text-[#64748B]">
                        {invalidDescription
                          ? "Không thể phê duyệt do mô tả tài liệu không hợp lệ."
                          : hasDownloadedReviewFile
                            ? "Tích chọn sau khi kiểm tra xong để bật nút Phê duyệt."
                            : "Hoàn tất Bước 1 trước khi tích xác nhận."}
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            </div>
          ) : doc.ragStatus !== "READY" ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="max-w-md rounded-[8px] border border-[#E2E8F0] bg-white p-5 text-center">
                <FileText className="mx-auto h-7 w-7 text-[#64748B]" />
                <h4 className="mt-2.5 text-[14px] font-semibold text-[#0F172A]">
                  Chưa có bản xem trước cho tệp Word (.docx)
                </h4>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#64748B]">
                  {doc.ragStatus === "PROCESSING"
                    ? "Tài liệu Word (.docx) chưa hoàn tất trích xuất nội dung."
                    : doc.ragStatus === "FAILED"
                      ? "Quá trình trích xuất nội dung của tài liệu Word (.docx) gặp lỗi."
                      : "Tài liệu Word (.docx) chưa qua bước trích xuất nội dung."}
                </p>
              </div>
            </div>
          ) : isPreviewLoading ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-[13px] text-[#64748B]">
              <Loader2 className="h-5 w-5 animate-spin text-[#0E4DA4]" />
              <span>Đang tải nội dung tài liệu…</span>
            </div>
          ) : activePreviewError ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <div
                role="alert"
                className="max-w-md rounded-[8px] border border-[#FECACA] bg-white p-5 text-center text-[13px]"
              >
                <p className="font-semibold text-[#0F172A]">Không thể tải nội dung</p>
                <p className="mt-1 text-[#B91C1C]">{activePreviewError}</p>
                <button
                  type="button"
                  onClick={() => setPreviewRetryCount((c) => c + 1)}
                  className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#FECACA] bg-white px-3 text-[12.5px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Thử lại</span>
                </button>
              </div>
            </div>
          ) : !activeMarkdownContent?.trim() ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="max-w-md rounded-[8px] border border-[#E2E8F0] bg-white p-5 text-center text-[13px] text-[#64748B]">
                <p className="font-semibold text-[#0F172A]">
                  Chưa có nội dung trích xuất để hiển thị
                </p>
                <button
                  type="button"
                  onClick={() => setPreviewRetryCount((c) => c + 1)}
                  className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-[12.5px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Thử lại</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="doc-thin-scrollbar min-h-0 flex-1 overflow-y-auto bg-white px-5 py-5 sm:px-8">
              <div className="mx-auto max-w-3xl text-[14.5px] leading-relaxed break-words">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={markdownComponents}
                >
                  {activeMarkdownContent}
                </ReactMarkdown>
              </div>
            </div>
          )}
        </section>

        {/* Cột phải: Thông tin yêu cầu & Quyết định (~28%, 380-408px trên desktop) */}
        <aside
          aria-label="Thông tin và quyết định xét duyệt"
          className={`min-h-0 flex-col border-t border-[#E2E8F0] bg-white lg:flex lg:w-[392px] xl:w-[408px] lg:shrink-0 lg:border-t-0 lg:border-l ${
            mobilePane === "INFO" ? "flex flex-1 lg:flex-none" : "hidden"
          }`}
        >
          <div className="doc-thin-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {isDocumentLoading && !doc ? (
              <div className="flex items-center gap-2 text-[13px] text-[#64748B]">
                <Loader2 className="h-4 w-4 animate-spin text-[#0E4DA4]" />
                <span>Đang tải thông tin…</span>
              </div>
            ) : !doc ? (
              <div
                role="alert"
                className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-[13px] text-[#B91C1C]"
              >
                <p className="font-semibold">Không có dữ liệu tài liệu</p>
                <p className="mt-1">
                  {documentLoadError ||
                    "Không tìm thấy dữ liệu chi tiết tương ứng với yêu cầu này."}
                </p>
                <button
                  type="button"
                  disabled={isDocumentLoading || isSubmitting}
                  onClick={onRetryLoadDocument}
                  className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#FECACA] bg-white px-2.5 text-[12px] font-medium text-[#B91C1C] cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Thử lại</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Ngữ cảnh yêu cầu / trạng thái gọn */}
                <div className="flex flex-wrap items-center gap-2">
                  {request ? (
                    <>
                      <DocumentRequestTypeBadge type={request.requestType} />
                      <DocumentRequestStatusBadge status={request.status} />
                    </>
                  ) : (
                    <DocumentUnifiedStatusBadge
                      lifecycleStatus={doc.lifecycleStatus}
                      ragStatus={doc.ragStatus}
                    />
                  )}
                </div>

                {/* Tên tài liệu (chỉ hiện 1 lần ở cột quyết định) */}
                <div>
                  <h2 className="font-display text-[17px] font-semibold leading-snug text-[#0F172A] [overflow-wrap:anywhere]">
                    {topTitleDoc}
                  </h2>
                </div>

                {/* Metadata */}
                <dl className="divide-y divide-[#F1F5F9] border-t border-[#E2E8F0] text-[13px]">
                  {request && (
                    <div className="py-2.5">
                      <dt className="text-[12px] font-medium text-[#64748B]">
                        Trạng thái tài liệu
                      </dt>
                      <dd className="mt-1">
                        <DocumentUnifiedStatusBadge
                          lifecycleStatus={doc.lifecycleStatus}
                          ragStatus={doc.ragStatus}
                        />
                      </dd>
                    </div>
                  )}
                  <div className="py-2.5">
                    <dt className="text-[12px] font-medium text-[#64748B]">
                      {request ? "Người gửi yêu cầu" : "Người tải lên"}
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#0F172A] [overflow-wrap:anywhere]">
                      {request?.requestedByName || doc.uploadedByName || "—"}
                      {doc.uploadedByEmail && (
                        <span className="block text-[12px] font-normal text-[#64748B] break-all">
                          {doc.uploadedByEmail}
                        </span>
                      )}
                    </dd>
                  </div>

                  <div className="py-2.5">
                    <dt className="text-[12px] font-medium text-[#64748B]">
                      {request ? "Ngày gửi yêu cầu" : "Ngày tạo"}
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#0F172A] tabular-nums">
                      {formatDateTimeVi(request?.createdAt ?? doc.createdAt)}
                    </dd>
                  </div>

                  <div className="py-2.5">
                    <dt className="text-[12px] font-medium text-[#64748B]">
                      Quyền tải tệp gốc
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#0F172A]">
                      {doc.allowDownload
                        ? "Cho phép sinh viên tải tệp gốc"
                        : "Hạn chế tải tệp gốc"}
                    </dd>
                  </div>

                  <div className="py-2.5">
                    <dt className="text-[12px] font-medium text-[#64748B]">Mô tả</dt>
                    <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-[#334155] [overflow-wrap:anywhere]">
                      {normalizeDocumentDescription(doc.description) || "Chưa có mô tả."}
                    </dd>
                  </div>
                </dl>

                {/* Hậu quả quyết định */}
                {isPendingDeleteReview && (
                  <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-[12.5px] text-[#7F1D1D]">
                    <div className="flex items-start gap-2">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]"
                        aria-hidden="true"
                      />
                      <div className="space-y-1.5">
                        <p className="font-semibold text-[#991B1B]">
                          Hậu quả khi phê duyệt ngừng sử dụng
                        </p>
                        <ul className="list-disc space-y-1 pl-4 leading-relaxed">
                          <li>Ngừng phục vụ Chatbot AI và gỡ dữ liệu khỏi chỉ mục tìm kiếm.</li>
                          <li>Ngừng xem trước và tải tệp gốc từ kho tài liệu.</li>
                          <li>Vẫn giữ thông tin nguồn cũ trong các hội thoại trước đó.</li>
                          <li>Trạng thái Đã lưu trữ không thể khôi phục lại.</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {isPendingAddReview && approvalConsequenceNote && (
                  <div
                    className={`rounded-[6px] border p-3 text-[12.5px] leading-relaxed ${
                      invalidDescription ||
                      activePreviewError ||
                      pdfRenderState?.renderError ||
                      reviewFileError
                        ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                    }`}
                  >
                    {approvalConsequenceNote}
                  </div>
                )}

                {/* Form nhập lý do từ chối ngay trong panel phải */}
                {canReviewDecision && isRejectFormOpen && (
                  <form
                    id="review-reject-form"
                    onSubmit={handleRejectSubmit}
                    className="space-y-2.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2]/40 p-3.5"
                  >
                    {activeRejectError && (
                      <div
                        role="alert"
                        className="rounded-[5px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]"
                      >
                        {activeRejectError}
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="document-reject-reason"
                        className="mb-1.5 block text-[13px] font-semibold text-[#0F172A]"
                      >
                        Lý do từ chối <span className="text-[#B91C1C]">*</span>
                      </label>
                      <textarea
                        id="document-reject-reason"
                        ref={rejectTextareaRef}
                        rows={3}
                        disabled={isSubmitting}
                        value={rejectionReason}
                        onChange={(e) => {
                          setRejectionReason(e.target.value);
                          if (localRejectError) setLocalRejectError(null);
                          onClearDecisionError?.();
                        }}
                        placeholder="Nhập lý do để Tư vấn viên nắm rõ và điều chỉnh…"
                        className={DOC_MODAL_TEXTAREA}
                      />
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Thanh hành động bám đáy panel (Desktop) */}
          {canReviewDecision ? (
            <footer className="hidden shrink-0 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 lg:block">
              {pdfConfirmation}
              {!isRejectFormOpen && decisionError && (
                <div
                  role="alert"
                  className="mb-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]"
                >
                  {decisionError}
                </div>
              )}

              {isRejectFormOpen ? (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setIsRejectFormOpen(false);
                      setLocalRejectError(null);
                      onClearDecisionError?.();
                    }}
                    className={DOC_BTN_MODAL_SECONDARY}
                  >
                    Quay lại
                  </button>
                  <button
                    type="submit"
                    form="review-reject-form"
                    disabled={isSubmitting}
                    className={DOC_BTN_MODAL_DANGER}
                  >
                    {submittingAction === "REJECT" && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Xác nhận từ chối</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting || isDocumentLoading}
                    onClick={handleOpenRejectForm}
                    className={DOC_BTN_MODAL_REJECT_OUTLINE}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Từ chối</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canApprove}
                    onClick={handleApproveClick}
                    className={
                      isPendingDeleteReview
                        ? DOC_BTN_MODAL_DANGER
                        : DOC_BTN_MODAL_PRIMARY
                    }
                  >
                    {submittingAction === "APPROVE" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isPendingDeleteReview ? (
                      <Archive className="h-3.5 w-3.5" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isPendingDeleteReview
                        ? "Phê duyệt ngừng sử dụng"
                        : "Phê duyệt"}
                    </span>
                  </button>
                </div>
              )}
            </footer>
          ) : (
            <footer className="hidden shrink-0 items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 lg:flex">
              {onRequestDiscontinuation && (
                <button
                  type="button"
                  onClick={onRequestDiscontinuation}
                  className={DOC_BTN_MODAL_REJECT_OUTLINE}
                >
                  Đề nghị ngừng sử dụng
                </button>
              )}
              <button
                type="button"
                onClick={handleRequestClose}
                className={DOC_BTN_MODAL_SECONDARY}
              >
                Đóng
              </button>
            </footer>
          )}
        </aside>
      </div>

      {/* Thanh hành động bám đáy cho Mobile (< lg) để quyết định luôn dễ chạm khi đọc PDF */}
      {canReviewDecision ? (
        <footer className="shrink-0 border-t border-[#E2E8F0] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          {pdfConfirmation}
          {!isRejectFormOpen && decisionError && (
            <div
              role="alert"
              className="mb-2.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]"
            >
              {decisionError}
            </div>
          )}

          {isRejectFormOpen ? (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setIsRejectFormOpen(false);
                  setLocalRejectError(null);
                  onClearDecisionError?.();
                }}
                className={`${DOC_BTN_MODAL_SECONDARY} flex-1`}
              >
                Quay lại
              </button>
              <button
                type="submit"
                form="review-reject-form"
                disabled={isSubmitting}
                className={`${DOC_BTN_MODAL_DANGER} flex-1`}
              >
                {submittingAction === "REJECT" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>Xác nhận từ chối</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSubmitting || isDocumentLoading}
                onClick={handleOpenRejectForm}
                className={DOC_BTN_MODAL_REJECT_OUTLINE}
              >
                <X className="h-3.5 w-3.5" />
                <span>Từ chối</span>
              </button>
              <button
                type="button"
                disabled={!canApprove}
                onClick={handleApproveClick}
                className={`${
                  isPendingDeleteReview
                    ? DOC_BTN_MODAL_DANGER
                    : DOC_BTN_MODAL_PRIMARY
                } flex-1`}
              >
                {submittingAction === "APPROVE" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isPendingDeleteReview ? (
                  <Archive className="h-3.5 w-3.5" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>
                  {isPendingDeleteReview
                    ? "Phê duyệt ngừng sử dụng"
                    : "Phê duyệt"}
                </span>
              </button>
            </div>
          )}
        </footer>
      ) : (
        <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-[#E2E8F0] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          {onRequestDiscontinuation && (
            <button
              type="button"
              onClick={onRequestDiscontinuation}
              className={DOC_BTN_MODAL_REJECT_OUTLINE}
            >
              Đề nghị ngừng sử dụng
            </button>
          )}
          <button
            type="button"
            onClick={handleRequestClose}
            className={DOC_BTN_MODAL_SECONDARY}
          >
            Đóng
          </button>
        </footer>
      )}
    </div>,
    window.document.body
  );
}
