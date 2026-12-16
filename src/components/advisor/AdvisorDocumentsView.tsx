import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/router";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronDown,
  Download,
  Edit2,
  Eye,
  FolderPlus,
  Loader2,
  Lock,
  Menu,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from "@/components/icons/hugeicons";
import { useAuth } from "@/contexts/AuthContext";
import { useAppLayout } from "@/layouts/AppLayout";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { useDocumentSync } from "@/hooks/useDocumentSync";
import { documentService } from "@/services/document.service";
import { ApiClientError } from "@/lib/api/api-error";
import type {
  CreateDocumentUpdateRequestPayload,
  DocumentItem,
  DocumentRagRequestResponse,
  DocumentUploadResponse,
} from "@/types/document";
import { isRemovedDraft, matchesDocumentOwnerPure } from "@/validations/document.v3-helpers";
import { hasDocumentMetadataChanges, validateDocumentDescription } from "@/validations/document.validation";
import { DocumentNotifications } from "@/components/documents/DocumentNotifications";
import { DocumentOrganizationControls } from "@/components/documents/DocumentOrganizationControls";
import { DocumentFolderBreadcrumb } from "@/components/documents/DocumentFolderBreadcrumb";
import { DocumentTableSkeleton } from "@/components/documents/DocumentTableSkeleton";
import {
  DocumentFolderBadges,
  FolderAssignSheet,
} from "@/components/documents/DocumentFolderActions";
import {
  DocumentMobileSelectionBar,
  DocumentRowSelectSlot,
  DocumentTableSelectionHeader,
} from "@/components/documents/DocumentSelectionControls";
import { DocumentBulkActionBar } from "@/components/documents/DocumentBulkActionBar";
import { DocumentUploadModal } from "@/components/documents/DocumentUploadModal";
import { DocumentUpdateRequestModal } from "@/components/documents/DocumentUpdateRequestModal";
import { DocumentDeleteRequestModal } from "@/components/documents/DocumentDeleteRequestModal";
import { DocumentReviewModal } from "@/components/documents/DocumentReviewModal";
import { FloatingPopover } from "@/components/documents/FloatingPopover";
import { DocumentQuickInfoDrawer } from "@/components/documents/DocumentQuickInfoDrawer";
import {
  DocumentRowActionsMenu,
  type DocumentRowActionItem,
} from "@/components/documents/DocumentRowActionsMenu";
import {
  matchesDocumentStageFilter,
  type DocumentStageFilter,
} from "@/components/documents/DocumentPipelineBar";
import {
  DEFAULT_DOCUMENT_EXTRA_FILTERS,
  applyDocumentExtraFilters,
  findDuplicateDocumentTitles,
  type DocumentExtraFilters,
} from "@/components/documents/documentFilters";
import {
  DocumentRequestStatusBadge,
  DocumentRequestTypeBadge,
  DocumentUnifiedStatusBadge,
  formatDateTimeVi,
  formatDateVi,
  formatDistinguishingFilename,
  formatFileSizeCompact,
  isPdfDocument,
  summarizeDocumentRequests,
} from "@/components/documents/DocumentStatusBadges";
import {
  DOC_BTN_COMPACT_PRIMARY,
  DOC_BTN_HEADER_PRIMARY,
  DOC_BTN_ICON_ONLY,
  DOC_BTN_MODAL_PRIMARY,
  DOC_BTN_MODAL_SECONDARY,
  DOC_BTN_ROW_ACTION_PRIMARY,
  DOC_BTN_ROW_NEUTRAL,
  DOC_EMPTY_STATE_CARD,
  DOC_ERROR_STATE_CARD,
  DOC_MODAL_BODY,
  DOC_MODAL_CLOSE_BTN,
  DOC_MODAL_FOOTER,
  DOC_MODAL_OVERLAY,
  DOC_MODAL_PANEL,
  DOC_TABLE_BODY,
  DOC_TABLE_CELL,
  DOC_TABLE_HEAD,
  DOC_TABLE_HEAD_CELL,
  DOC_TABLE_ROW,
  DOC_TABLE_ROW_SELECTED,
} from "@/components/documents/documentTableStyles";

const REQUEST_TYPE_SHORT_LABELS: Record<DocumentRagRequestResponse["requestType"], string> = {
  ADD: "Thêm mới",
  UPDATE: "Cập nhật",
  DELETE: "Ngừng sử dụng",
};

function ReviewResult({
  request,
  onOpen,
}: {
  request: DocumentRagRequestResponse;
  onOpen: () => void;
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reason = request.status === "REJECTED" && request.rejectionReason?.trim();
  const kind = REQUEST_TYPE_SHORT_LABELS[request.requestType];

  useEffect(() => () => clearTimeout(timer.current), []);

  const show = () => {
    clearTimeout(timer.current);
    if (reason) setPreview(true);
  };
  const close = () => {
    clearTimeout(timer.current);
    setPreview(false);
  };
  const leave = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(close, 160);
  };

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="inline-flex min-h-10 @4xl:min-h-8 items-center gap-1 whitespace-nowrap rounded-md cursor-pointer hover:underline focus-visible:outline-2 focus-visible:outline-[#0E4DA4]"
        aria-haspopup="dialog"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") show();
        }}
        onPointerLeave={leave}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) show();
        }}
        onBlur={close}
        onClick={() => {
          close();
          onOpen();
        }}
      >
        <span className="sr-only">Xem yêu cầu {kind}. </span>
        {request.status === "APPROVED" ? (
          <span className="inline-flex items-center gap-1 text-[12.5px] text-[#475569]">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Đã duyệt
          </span>
        ) : (
          <DocumentRequestStatusBadge status={request.status} />
        )}
        {request.requestType !== "ADD" && (
          <span aria-hidden="true" className="text-[12px] text-[#64748B]">
            · {request.requestType === "DELETE" ? "Ngừng dùng" : kind}
          </span>
        )}
        {reason && <span className="sr-only">Lý do từ chối. {reason}</span>}
      </button>
      {reason && preview && (
        <FloatingPopover open anchorRef={anchor} onClose={() => queueMicrotask(close)} widthClass="w-72" ariaLabel="Lý do từ chối">
          <div onMouseEnter={show} onMouseLeave={leave} className="p-4 text-left text-[13px] leading-5 whitespace-normal [overflow-wrap:anywhere]">
            <p className="font-semibold">Lý do từ chối</p>
            <p className="mt-1 whitespace-pre-wrap text-[#334155]">{reason}</p>
            <p className="mt-2 text-[12px] text-[#64748B]">
              {[request.reviewedByName, request.reviewedAt && formatDateTimeVi(request.reviewedAt)].filter(Boolean).join(" · ")}
            </p>
          </div>
        </FloatingPopover>
      )}
    </>
  );
}

type AdvisorDocTab = "DOCUMENTS" | "REQUESTS";

interface ConfirmAddState {
  doc: DocumentItem;
  previousRejectedRequest: DocumentRagRequestResponse | null;
}

function isActiveReadyDocument(doc: DocumentItem) {
  return doc.lifecycleStatus === "ACTIVE" && doc.ragStatus === "READY";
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

interface ConfirmAddRequestModalProps {
  doc: DocumentItem;
  previousRejectedRequest: DocumentRagRequestResponse | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

function ConfirmAddRequestModal({
  doc,
  previousRejectedRequest,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: ConfirmAddRequestModalProps) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isResend = previousRejectedRequest !== null;

  useEffect(() => {
    const winDoc = window.document;
    previousFocusRef.current = winDoc.activeElement as HTMLElement | null;
    const prevOverflow = winDoc.body.style.overflow;
    winDoc.body.style.overflow = "hidden";

    const focusFrame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(focusFrame);
      winDoc.body.style.overflow = prevOverflow;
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
        if (!isSubmitting) onClose();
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
  }, [isSubmitting, onClose]);

  return (
    <div
      className={DOC_MODAL_OVERLAY}
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-add-request-title"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className={`${DOC_MODAL_PANEL} max-w-lg`}
      >
        <div className={`${DOC_MODAL_BODY} space-y-4`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3
                id="confirm-add-request-title"
                className="font-display text-[18px] font-bold leading-snug text-[#0F172A]"
              >
                {isResend
                  ? "Gửi lại yêu cầu thêm tài liệu"
                  : "Gửi yêu cầu thêm tài liệu"}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#64748B]">
                {isResend
                  ? "Xác nhận gửi lại yêu cầu để Quản trị viên xem xét lại tài liệu này."
                  : "Sau khi gửi, Quản trị viên sẽ kiểm tra nội dung trước khi đưa vào xử lý cho Chatbot AI."}
              </p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => {
                if (!isSubmitting) onClose();
              }}
              disabled={isSubmitting}
              aria-label="Đóng hộp thoại xác nhận"
              className={DOC_MODAL_CLOSE_BTN}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3 text-[13px] font-medium text-[#B91C1C]"
            >
              {errorMessage}
            </div>
          )}

          {isResend && previousRejectedRequest && (
            <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-[13px] text-[#B91C1C]">
              <p className="font-semibold">
                Lý do từ chối lần trước
                {previousRejectedRequest.reviewedAt
                  ? ` (${formatDateVi(previousRejectedRequest.reviewedAt)})`
                  : ""}
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#0F172A]">
                {previousRejectedRequest.rejectionReason?.trim() ||
                  "Không có ghi chú lý do."}
              </p>
            </div>
          )}

          <dl className="grid grid-cols-1 gap-x-4 gap-y-2.5 border-y border-[#E2E8F0] py-3.5 sm:grid-cols-[120px_1fr]">
            <dt className="text-[12.5px] font-medium text-[#64748B]">Tên tài liệu</dt>
            <dd className="text-[13.5px] font-semibold text-[#0F172A] [overflow-wrap:anywhere]">
              {doc.title}
            </dd>

            <dt className="text-[12.5px] font-medium text-[#64748B]">Tên tệp</dt>
            <dd className="text-[13.5px] font-medium text-[#0F172A] [overflow-wrap:anywhere]">
              {doc.originalFilename}{" "}
              <span className="whitespace-nowrap font-normal text-[#64748B] tabular-nums">
                ({formatFileSizeCompact(doc.sizeBytes)})
              </span>
            </dd>

            <dt className="text-[12.5px] font-medium text-[#64748B]">Quyền tải về</dt>
            <dd className="text-[13.5px] font-medium text-[#0F172A]">
              {doc.allowDownload
                ? "Cho phép sinh viên tải"
                : "Hạn chế tải tệp gốc"}
            </dd>

            {doc.description && (
              <>
                <dt className="text-[12.5px] font-medium text-[#64748B]">Mô tả</dt>
                <dd className="text-[13.5px] text-[#334155] [overflow-wrap:anywhere]">
                  {doc.description}
                </dd>
              </>
            )}
          </dl>
        </div>

        <div className={`${DOC_MODAL_FOOTER} flex justify-end gap-2.5`}>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={DOC_BTN_MODAL_SECONDARY}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={DOC_BTN_MODAL_PRIMARY}
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isResend ? "Xác nhận gửi lại" : "Xác nhận gửi"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdvisorDocumentsView() {
  const { user } = useAuth();
  const router = useRouter();
  const { openSidebar } = useAppLayout();
  const workspace = useDocumentWorkspace();
  const { reloadFolders, syncViewSnapshot, exitSelectionMode, pruneSelection } =
    workspace;

  const activeTab: AdvisorDocTab =
    router.query.tab === "requests" ? "REQUESTS" : "DOCUMENTS";

  const pendingRequestId = useRef<string | null>(null);
  const scrollToRequestId = useRef<string | null>(null);
  const mainScrollRef = useRef<HTMLDivElement>(null);
  const savedDocScrollRef = useRef(0);

  const setActiveTab = useCallback(
    (tab: AdvisorDocTab) => {
      if (tab === activeTab) return;
      pendingRequestId.current = null;
      scrollToRequestId.current = null;
      exitSelectionMode();
      if (activeTab === "DOCUMENTS" && mainScrollRef.current) {
        savedDocScrollRef.current = mainScrollRef.current.scrollTop;
      }
      const query = { ...router.query };
      delete query.requestId;
      if (tab === "REQUESTS") {
        query.tab = "requests";
      } else {
        delete query.tab;
      }
      void router.push({ pathname: router.pathname, query }, undefined, {
        shallow: true,
      });
    },
    [activeTab, exitSelectionMode, router]
  );

  useEffect(() => {
    if (activeTab === "DOCUMENTS" && mainScrollRef.current) {
      const targetTop = savedDocScrollRef.current;
      window.requestAnimationFrame(() => {
        if (mainScrollRef.current) {
          mainScrollRef.current.scrollTop = targetTop;
        }
      });
    }
  }, [activeTab]);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [requests, setRequests] = useState<DocumentRagRequestResponse[]>([]);
  const [isDocumentsLoading, setIsDocumentsLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [isRequestsLoading, setIsRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [stageFilter, setStageFilter] = useState<DocumentStageFilter>("ALL");
  const [extraFilters, setExtraFilters] = useState<DocumentExtraFilters>(
    DEFAULT_DOCUMENT_EXTRA_FILTERS
  );

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{
    text: string;
    type: "info" | "success" | "error";
    loading?: boolean;
    retryConflict?: boolean;
    ctaDocumentId?: string;
  } | null>(null);
  const [recentlySavedDraftIds, setRecentlySavedDraftIds] = useState<Set<string>>(
    () => new Set()
  );

  const [quickInfoDocId, setQuickInfoDocId] = useState<string | null>(null);
  const [rowFolderTarget, setRowFolderTarget] = useState<{
    doc: DocumentItem;
    anchorEl: HTMLElement | null;
  } | null>(null);

  const [confirmingAdd, setConfirmingAdd] = useState<ConfirmAddState | null>(null);
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);
  const [addModalError, setAddModalError] = useState<string | null>(null);
  const submittingAddRef = useRef(false);

  const [editingUpdateDoc, setEditingUpdateDoc] = useState<DocumentItem | null>(null);
  const [isSubmittingUpdate, setIsSubmittingUpdate] = useState(false);
  const [updateModalError, setUpdateModalError] = useState<string | null>(null);
  const submittingUpdateRef = useRef(false);

  const [confirmingDeleteDoc, setConfirmingDeleteDoc] = useState<DocumentItem | null>(null);
  const [isSubmittingDelete, setIsSubmittingDelete] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const submittingDeleteRef = useRef(false);

  const [expandedRequestIds, setExpandedRequestIds] = useState<Set<string>>(
    () => new Set()
  );
  const [viewingDocumentId, setViewingDocumentId] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const reloadSeqRef = useRef(0);

  const documentsSeq = useRef(0);
  const requestsSeq = useRef(0);

  const fetchDocuments = useCallback(async (silent = false): Promise<boolean> => {
    const seq = ++documentsSeq.current;
    try {
      if (!silent) {
        setIsDocumentsLoading(true);
        setDocumentsError(null);
      }
      const data = await documentService.getDocuments();
      if (seq !== documentsSeq.current || !isMountedRef.current) return false;
      setDocumentsError(null);
      setDocuments(data);
      return true;
    } catch (err: unknown) {
      if (seq !== documentsSeq.current || silent) return false;
      if (err instanceof ApiClientError) {
        setDocumentsError(err.message);
      } else {
        setDocumentsError("Không thể tải danh sách tài liệu.");
      }
      return false;
    } finally {
      if (seq === documentsSeq.current) setIsDocumentsLoading(false);
    }
  }, []);

  const fetchRequests = useCallback(async (silent = false): Promise<boolean> => {
    const seq = ++requestsSeq.current;
    try {
      if (!silent) {
        setIsRequestsLoading(true);
        setRequestsError(null);
      }
      const data = await documentService.getMyRequests();
      if (seq !== requestsSeq.current || !isMountedRef.current) return false;
      setRequestsError(null);
      setRequests(data);
      if (silent) return true;
      const id = pendingRequestId.current;
      if (id) {
        pendingRequestId.current = null;
        const found = data.some((item) => item.id === id);
        scrollToRequestId.current = found ? id : null;
        setExpandedRequestIds(new Set(found ? [id] : []));
        setBannerMessage(found ? null : {
          text: "Yêu cầu không còn trong lịch sử của bạn.",
          type: "info",
        });
        void router.replace({ pathname: router.pathname, query: { tab: "requests" } }, undefined, { shallow: true });
      }
      return true;
    } catch (err: unknown) {
      if (seq !== requestsSeq.current || silent) return false;
      if (err instanceof ApiClientError) {
        setRequestsError(err.message);
      } else {
        setRequestsError("Không thể tải danh sách yêu cầu.");
      }
      return false;
    } finally {
      if (seq === requestsSeq.current) setIsRequestsLoading(false);
    }
  }, [router]);

  const initialLoadReady = useDocumentSync({
    hasProcessing: documents.some((doc) => doc.ragStatus === "PROCESSING"),
    busy: isDocumentsLoading || isRequestsLoading || isSubmittingAdd || isSubmittingUpdate || isSubmittingDelete,
    fetchDocuments,
    fetchRequests,
  });

  const reloadAfterConflict = useCallback(async () => {
    const seq = ++reloadSeqRef.current;
    setBannerMessage({
      text: "Yêu cầu đã thay đổi. Đang tải lại danh sách…",
      type: "info",
      loading: true,
    });
    const [reqOk, docOk] = await Promise.all([
      fetchRequests(),
      fetchDocuments(),
    ]);
    if (!isMountedRef.current || reloadSeqRef.current !== seq) return;
    if (reqOk && docOk) {
      setBannerMessage({
        text: "Yêu cầu đã thay đổi trước đó. Danh sách đã được cập nhật.",
        type: "info",
      });
    } else {
      setBannerMessage({
        text: "Yêu cầu đã thay đổi. Chưa tải lại được danh sách.",
        type: "error",
        retryConflict: true,
      });
    }
  }, [fetchDocuments, fetchRequests]);

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    reloadFolders();
    try {
      await Promise.all([fetchDocuments(), fetchRequests()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchDocuments, fetchRequests, isRefreshing, reloadFolders]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const hasLoaded = useRef(false);
  const requestId = router.query.requestId;
  useEffect(() => {
    if (!router.isReady || !initialLoadReady || (!requestId && hasLoaded.current)) return;
    hasLoaded.current = true;
    pendingRequestId.current = typeof requestId === "string" ? requestId : null;
    void fetchDocuments();
    void fetchRequests();
  }, [router.isReady, initialLoadReady, requestId, fetchDocuments, fetchRequests]);

  useEffect(() => {
    const id = scrollToRequestId.current;
    if (!id || !expandedRequestIds.has(id) || isDocumentsLoading) return;
    scrollToRequestId.current = null;
    for (const prefix of ["mobile-request-detail-", "request-detail-"]) {
      const detail = document.getElementById(prefix + id);
      if (detail?.getClientRects().length) detail.scrollIntoView({ block: "center" });
    }
  }, [expandedRequestIds, isDocumentsLoading]);

  const documentMap = useMemo(() => {
    const map = new Map<string, DocumentItem>();
    for (const doc of documents) {
      map.set(doc.documentId, doc);
    }
    return map;
  }, [documents]);

  const activeViewingDocument = useMemo(
    () => (viewingDocumentId ? documentMap.get(viewingDocumentId) ?? null : null),
    [documentMap, viewingDocumentId]
  );

  const quickInfoDocument = useMemo(
    () => (quickInfoDocId ? documentMap.get(quickInfoDocId) ?? null : null),
    [documentMap, quickInfoDocId]
  );

  const handleViewerAccessForbidden = useCallback(async () => {
    const seq = ++reloadSeqRef.current;
    const [docOk, reqOk] = await Promise.all([
      fetchDocuments(),
      fetchRequests(),
    ]);
    if (!isMountedRef.current || reloadSeqRef.current !== seq) return;
    if (docOk && reqOk) {
      setBannerMessage({
        text: "Trạng thái hoặc quyền truy cập tài liệu đã thay đổi. Danh sách đã được đồng bộ lại.",
        type: "info",
      });
    }
  }, [fetchDocuments, fetchRequests]);

  const ensureDocumentsTab = useCallback(() => {
    setActiveTab("DOCUMENTS");
  }, [setActiveTab]);

  useEffect(() => {
    syncViewSnapshot({
      documents,
      advisorRequests: requests,
      advisorRequestsStatus: isRequestsLoading
        ? "loading"
        : requestsError
          ? "error"
          : "ready",
      currentUserId: user?.id,
      currentUserEmail: user?.email,
      activeSection: activeTab,
      onEnsureDocumentsTab: ensureDocumentsTab,
    });
  }, [
    syncViewSnapshot,
    documents,
    requests,
    isRequestsLoading,
    requestsError,
    user?.id,
    user?.email,
    activeTab,
    ensureDocumentsTab,
  ]);

  const documentsAfterExtraFilters = useMemo(
    () => applyDocumentExtraFilters(workspace.scopedDocuments, extraFilters),
    [workspace.scopedDocuments, extraFilters]
  );

  const filteredDocuments = useMemo(
    () =>
      documentsAfterExtraFilters.filter((doc) =>
        matchesDocumentStageFilter(doc, stageFilter)
      ),
    [documentsAfterExtraFilters, stageFilter]
  );

  const duplicateTitles = useMemo(
    () => findDuplicateDocumentTitles(filteredDocuments),
    [filteredDocuments]
  );

  const visibleDocumentIds = useMemo(
    () => filteredDocuments.map((doc) => doc.documentId),
    [filteredDocuments]
  );
  const selectedDocumentIds = useMemo(
    () => visibleDocumentIds.filter((id) => workspace.selected.has(id)),
    [visibleDocumentIds, workspace.selected]
  );

  useEffect(() => {
    pruneSelection(visibleDocumentIds);
  }, [pruneSelection, visibleDocumentIds]);

  useEffect(() => {
    if (activeTab !== "DOCUMENTS" || !workspace.isSelectionMode) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (window.document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      exitSelectionMode();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, exitSelectionMode, workspace.isSelectionMode]);

  const sortedRequests = useMemo(() => {
    return [...requests].sort((a, b) => {
      const ta = Date.parse(a.createdAt);
      const tb = Date.parse(b.createdAt);
      return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
    });
  }, [requests]);

  const sameDayMultiDocDates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const req of requests) {
      const key = `${req.documentId}::${formatDateVi(req.createdAt)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const multi = new Set<string>();
    for (const [key, count] of counts) {
      if (count > 1) multi.add(key);
    }
    return multi;
  }, [requests]);

  if (user && user.role !== "ADVISOR") {
    return (
      <div className="m-6 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] p-6 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-[#B91C1C]" />
        <h2 className="mt-2 text-sm font-semibold text-[#B91C1C]">
          Không có quyền truy cập
        </h2>
        <p className="mt-1 text-xs text-[#7F1D1D]">
          Trang này chỉ dành cho tài khoản Tư vấn viên.
        </p>
      </div>
    );
  }

  const isOwnedByCurrentAdvisor = (doc: DocumentItem) =>
    matchesDocumentOwnerPure(doc, user?.id, user?.email);

  const isOwnUnindexedDraft = (doc: DocumentItem) =>
    isOwnedByCurrentAdvisor(doc) &&
    doc.lifecycleStatus === "DRAFT" &&
    doc.ragStatus === "NOT_INDEXED";

  const canOpenFullContent = (doc: DocumentItem) =>
    isActiveReadyDocument(doc) || isOwnUnindexedDraft(doc);

  const canRequestDiscontinuation = (doc: DocumentItem) =>
    isActiveReadyDocument(doc) &&
    isOwnedByCurrentAdvisor(doc) &&
    !isRequestsLoading &&
    !requestsError &&
    !summarizeDocumentRequests(requests, doc.documentId).hasPendingRequest;

  const getDraftCapabilities = (doc: DocumentItem) => {
    const summary = summarizeDocumentRequests(requests, doc.documentId);
    if (
      !isOwnUnindexedDraft(doc) ||
      isDocumentsLoading || documentsError ||
      isRequestsLoading || requestsError ||
      summary.hasPendingRequest || summary.hasApprovedAddRequest
    ) {
      return {
        canEdit: false,
        canSendAdd: false,
        canResendAdd: false,
        canDelete: false,
        needsDescription: false,
        previousRejectedRequest: null,
      };
    }

    const previousRejectedRequest = summary.latestRejectedAddRequest;
    const needsDescription = Boolean(validateDocumentDescription(doc.description));

    return {
      canEdit: true,
      canSendAdd: !needsDescription && !previousRejectedRequest,
      canResendAdd: !needsDescription && Boolean(previousRejectedRequest),
      canDelete: true,
      needsDescription,
      previousRejectedRequest,
    };
  };

  const getRequestActions = (req: DocumentRagRequestResponse) => {
    const doc = documentMap.get(req.documentId);
    const caps = doc && req.status === "REJECTED" && req.requestType === "ADD"
      ? getDraftCapabilities(doc)
      : null;
    return {
      doc,
      isDraftRemoved: isRemovedDraft(req),
      canActOnRejectedAdd: caps?.previousRejectedRequest?.id === req.id,
      canResend: caps?.canResendAdd,
    };
  };

  const handleUploadSuccess = (uploaded: DocumentUploadResponse) => {
    void fetchDocuments();
    reloadSeqRef.current += 1;
    setBannerMessage({
      text: `Đã lưu bản nháp “${uploaded.title}”.`,
      type: "success",
      ctaDocumentId: uploaded.documentId,
    });
  };

  const handleConfirmSendAddRequest = async () => {
    if (!confirmingAdd || submittingAddRef.current) return;

    const targetDoc = documentMap.get(confirmingAdd.doc.documentId);
    if (!targetDoc) {
      setAddModalError("Không tìm thấy thông tin tài liệu.");
      return;
    }
    const isResend = confirmingAdd.previousRejectedRequest !== null;

    if (!isOwnedByCurrentAdvisor(targetDoc)) {
      setAddModalError(
        !targetDoc.uploadedById && !targetDoc.uploadedByEmail
          ? "Thiếu thông tin người tải lên, không thể gửi yêu cầu."
          : "Bạn chỉ có thể gửi yêu cầu cho tài liệu do chính mình tải lên."
      );
      return;
    }

    if (validateDocumentDescription(targetDoc.description)) {
      setAddModalError("Vui lòng cập nhật mô tả bản nháp trước khi gửi duyệt.");
      return;
    }

    const caps = getDraftCapabilities(targetDoc);
    if (
      (!caps.canSendAdd && !caps.canResendAdd) ||
      caps.previousRejectedRequest?.id !== confirmingAdd.previousRejectedRequest?.id
    ) {
      setAddModalError("Trạng thái tài liệu đã thay đổi. Vui lòng kiểm tra lại danh sách.");
      return;
    }

    submittingAddRef.current = true;
    setIsSubmittingAdd(true);
    setAddModalError(null);

    try {
      await documentService.createAddRequest(targetDoc.documentId);
      const docTitle = targetDoc.title;
      setConfirmingAdd(null);
      setRecentlySavedDraftIds((prev) => {
        if (!prev.has(targetDoc.documentId)) return prev;
        const next = new Set(prev);
        next.delete(targetDoc.documentId);
        return next;
      });
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: isResend
          ? `Đã gửi lại yêu cầu thêm tài liệu “${docTitle}”. Vui lòng chờ Quản trị viên xét duyệt.`
          : `Đã gửi yêu cầu thêm tài liệu “${docTitle}”. Vui lòng chờ Quản trị viên xét duyệt.`,
        type: "success",
      });
      await Promise.all([fetchRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setConfirmingAdd(null);
          await reloadAfterConflict();
        } else if (err.status === 403) {
          setAddModalError(
            "Bạn chỉ có thể gửi yêu cầu cho tài liệu do chính mình tải lên."
          );
        } else if (err.status === 404) {
          setAddModalError("Không tìm thấy thông tin tài liệu.");
        } else {
          setAddModalError(
            err.message || "Gửi yêu cầu thất bại. Vui lòng thử lại."
          );
        }
      } else if (err instanceof Error) {
        setAddModalError(err.message);
      } else {
        setAddModalError(
          "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại dịch vụ."
        );
      }
    } finally {
      submittingAddRef.current = false;
      setIsSubmittingAdd(false);
    }
  };

  const handleSaveDraft = async (
    payload: CreateDocumentUpdateRequestPayload
  ) => {
    if (!editingUpdateDoc || submittingUpdateRef.current) return;

    const targetDoc = documentMap.get(editingUpdateDoc.documentId);
    if (!targetDoc || !getDraftCapabilities(targetDoc).canEdit) {
      setUpdateModalError("Không thể sửa bản nháp này. Vui lòng kiểm tra lại trạng thái tài liệu.");
      return;
    }
    if (
      targetDoc.updatedAt !== editingUpdateDoc.updatedAt ||
      hasDocumentMetadataChanges(editingUpdateDoc, targetDoc)
    ) {
      setUpdateModalError("Bản nháp đã được cập nhật ở phiên khác. Vui lòng mở lại bản nháp để xem thông tin mới.");
      return;
    }

    submittingUpdateRef.current = true;
    setIsSubmittingUpdate(true);
    setUpdateModalError(null);

    try {
      await documentService.updateDraft(targetDoc.documentId, payload);
      setEditingUpdateDoc(null);
      setRecentlySavedDraftIds((prev) => {
        const next = new Set(prev);
        next.add(targetDoc.documentId);
        return next;
      });
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: `Đã lưu thông tin bản nháp “${payload.title}”.`,
        type: "success",
        ctaDocumentId: targetDoc.documentId,
      });
      await Promise.all([fetchRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setEditingUpdateDoc(null);
          await reloadAfterConflict();
        } else if (err.status === 403) {
          setUpdateModalError("Bạn chỉ có thể sửa bản nháp do chính mình tải lên.");
        } else if (err.status === 404) {
          setUpdateModalError("Không tìm thấy thông tin tài liệu.");
        } else {
          setUpdateModalError(
            err.message || "Lưu bản nháp thất bại. Vui lòng thử lại."
          );
        }
      } else if (err instanceof Error) {
        setUpdateModalError(err.message);
      } else {
        setUpdateModalError(
          "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại dịch vụ."
        );
      }
    } finally {
      submittingUpdateRef.current = false;
      setIsSubmittingUpdate(false);
    }
  };

  const handleConfirmSendDeleteRequest = async () => {
    if (!confirmingDeleteDoc || submittingDeleteRef.current) return;

    const targetDoc = confirmingDeleteDoc;
    if (!isOwnedByCurrentAdvisor(targetDoc)) {
      setDeleteModalError(
        "Bạn chỉ có thể gửi yêu cầu ngừng sử dụng cho tài liệu do chính mình tải lên."
      );
      return;
    }

    submittingDeleteRef.current = true;
    setIsSubmittingDelete(true);
    setDeleteModalError(null);

    try {
      const isDraft = targetDoc.lifecycleStatus === "DRAFT";
      if (isDraft) {
        await documentService.deleteDraft(targetDoc.documentId);
      } else {
        await documentService.createDeleteRequest(targetDoc.documentId);
      }
      setConfirmingDeleteDoc(null);
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: isDraft
          ? "Đã xóa bản nháp (lịch sử các yêu cầu bị từ chối vẫn được giữ)."
          : "Đã gửi yêu cầu ngừng sử dụng. Tài liệu vẫn đang sử dụng cho đến khi Quản trị viên phê duyệt.",
        type: "success",
      });
      await Promise.all([fetchRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setConfirmingDeleteDoc(null);
          await reloadAfterConflict();
        } else if (err.status === 403) {
          setDeleteModalError(
            "Bạn chỉ có thể gửi yêu cầu ngừng sử dụng cho tài liệu do chính mình tải lên."
          );
        } else if (err.status === 404) {
          setDeleteModalError("Không tìm thấy thông tin tài liệu.");
        } else {
          setDeleteModalError(
            err.message || "Gửi yêu cầu ngừng sử dụng thất bại. Vui lòng thử lại."
          );
        }
      } else if (err instanceof Error) {
        setDeleteModalError(err.message);
      } else {
        setDeleteModalError(
          "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại dịch vụ."
        );
      }
    } finally {
      submittingDeleteRef.current = false;
      setIsSubmittingDelete(false);
    }
  };

  const handleDownloadDocument = async (doc: DocumentItem) => {
    try {
      const { blob, filename } = await documentService.downloadDocument(doc.documentId);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = filename || doc.originalFilename || doc.title;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: unknown) {
      setBannerMessage({
        text:
          err instanceof ApiClientError
            ? err.message
            : "Không thể tải tệp gốc. Vui lòng thử lại.",
        type: "error",
      });
    }
  };

  const buildRowActionItems = (doc: DocumentItem): DocumentRowActionItem[] => {
    const caps = getDraftCapabilities(doc);
    const items: DocumentRowActionItem[] = [
      {
        id: "info",
        label: "Xem thông tin nhanh",
        icon: <Eye className="h-4 w-4" />,
        onSelect: () => setQuickInfoDocId(doc.documentId),
      },
    ];

    if (canOpenFullContent(doc)) {
      items.push({
        id: "view-content",
        label: "Xem nội dung đầy đủ",
        icon: <Eye className="h-4 w-4" />,
        onSelect: () => setViewingDocumentId(doc.documentId),
      });
    }

    const isStatusLocked =
      doc.lifecycleStatus === "DRAFT" &&
      (doc.ragStatus === "PROCESSING" || doc.ragStatus === "FAILED");
    if (doc.allowDownload && doc.lifecycleStatus !== "ARCHIVED" && !isStatusLocked) {
      items.push({
        id: "download",
        label: "Tải tệp gốc",
        icon: <Download className="h-4 w-4" />,
        onSelect: () => void handleDownloadDocument(doc),
      });
    }

    items.push({
      id: "folder",
      label: "Xếp vào thư mục",
      icon: <FolderPlus className="h-4 w-4" />,
      onSelect: (triggerEl) => {
        setRowFolderTarget({ doc, anchorEl: triggerEl ?? null });
      },
    });

    if (caps.canEdit) {
      items.push({
        id: "edit",
        label: caps.needsDescription ? "Bổ sung mô tả" : "Sửa bản nháp",
        icon: <Edit2 className="h-4 w-4" />,
        separatorBefore: true,
        onSelect: () => {
          setUpdateModalError(null);
          setEditingUpdateDoc(doc);
        },
      });
    }

    if (caps.canSendAdd || caps.canResendAdd) {
      items.push({
        id: "submit-add",
        label: caps.canResendAdd ? "Gửi lại yêu cầu" : "Gửi duyệt",
        icon: <Send className="h-4 w-4" />,
        onSelect: () => {
          setAddModalError(null);
          setConfirmingAdd({
            doc,
            previousRejectedRequest: caps.previousRejectedRequest,
          });
        },
      });
    }

    if (caps.canDelete) {
      items.push({
        id: "delete-draft",
        label: "Xóa bản nháp",
        icon: <Trash2 className="h-4 w-4" />,
        tone: "danger",
        separatorBefore: true,
        onSelect: () => {
          setDeleteModalError(null);
          setConfirmingDeleteDoc(doc);
        },
      });
    }

    if (canRequestDiscontinuation(doc)) {
      items.push({
        id: "request-delete",
        label: "Đề nghị ngừng sử dụng",
        icon: <Ban className="h-4 w-4" />,
        tone: "danger",
        separatorBefore: true,
        onSelect: () => {
          setDeleteModalError(null);
          setConfirmingDeleteDoc(doc);
        },
      });
    }

    return items;
  };

  const renderRequestCell = (doc: DocumentItem) => {
    if (isRequestsLoading) {
      return <span className="text-[12px] text-[#64748B]">Đang kiểm tra…</span>;
    }
    if (requestsError) {
      return (
        <div className="flex items-center gap-1.5 whitespace-nowrap text-[12px]">
          <span className="text-[#B91C1C]">Không rõ trạng thái</span>
          <button
            type="button"
            onClick={() => void fetchRequests()}
            className="font-medium text-[#0E4DA4] hover:underline cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      );
    }

    const summary = summarizeDocumentRequests(requests, doc.documentId);
    const displayReq = summary.displayRequest;

    if (!displayReq) {
      return isOwnUnindexedDraft(doc) ? (
        <span className="text-[12.5px] text-[#64748B]">Chưa gửi</span>
      ) : (
        <span className="text-[12.5px] text-[#94A3B8]">—</span>
      );
    }

    return (
      <ReviewResult
        request={displayReq}
        onOpen={() => setQuickInfoDocId(doc.documentId)}
      />
    );
  };

  const renderDraftPrimaryButton = (doc: DocumentItem, mobileCompact = false) => {
    const caps = getDraftCapabilities(doc);
    if (!caps.canEdit && !caps.canSendAdd && !caps.canResendAdd) return null;

    const btnClass = mobileCompact
      ? DOC_BTN_ROW_NEUTRAL
      : DOC_BTN_ROW_ACTION_PRIMARY;

    if (caps.needsDescription) {
      return (
        <button
          type="button"
          onClick={() => {
            setUpdateModalError(null);
            setEditingUpdateDoc(doc);
          }}
          className={btnClass}
        >
          Bổ sung mô tả
        </button>
      );
    }

    if (caps.previousRejectedRequest && !recentlySavedDraftIds.has(doc.documentId)) {
      return (
        <button
          type="button"
          onClick={() => {
            setUpdateModalError(null);
            setEditingUpdateDoc(doc);
          }}
          className={btnClass}
        >
          Sửa bản nháp
        </button>
      );
    }

    if (caps.canResendAdd) {
      return (
        <button
          type="button"
          onClick={() => {
            setAddModalError(null);
            setConfirmingAdd({
              doc,
              previousRejectedRequest: caps.previousRejectedRequest,
            });
          }}
          className={btnClass}
        >
          Gửi lại
        </button>
      );
    }

    if (caps.canSendAdd) {
      return (
        <button
          type="button"
          onClick={() => {
            setAddModalError(null);
            setConfirmingAdd({ doc, previousRejectedRequest: null });
          }}
          className={btnClass}
        >
          Gửi duyệt
        </button>
      );
    }

    return null;
  };

  const toggleRequestDetail = (requestId: string) => {
    setExpandedRequestIds((prev) => {
      const next = new Set(prev);
      if (next.has(requestId)) next.delete(requestId);
      else next.add(requestId);
      return next;
    });
  };

  const formatSentTime = (req: DocumentRagRequestResponse): string => {
    const day = formatDateVi(req.createdAt);
    return sameDayMultiDocDates.has(`${req.documentId}::${day}`)
      ? formatDateTimeVi(req.createdAt)
      : day;
  };

  const resetAllViewFilters = () => {
    workspace.resetAllFilters();
    setStageFilter("ALL");
    setExtraFilters(DEFAULT_DOCUMENT_EXTRA_FILTERS);
  };

  const bannerDoc = bannerMessage?.ctaDocumentId
    ? documentMap.get(bannerMessage.ctaDocumentId)
    : null;
  const bannerCaps = bannerDoc ? getDraftCapabilities(bannerDoc) : null;
  const quickInfoSummary = quickInfoDocument
    ? summarizeDocumentRequests(requests, quickInfoDocument.documentId)
    : null;
  const quickInfoDraftCaps = quickInfoDocument
    ? getDraftCapabilities(quickInfoDocument)
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      {/* Hàng 1: Tiêu đề + Làm mới (icon-only) + Tải tài liệu */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-1 border-b border-[#E2E8F0] px-4 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-1 sm:gap-2.5">
          <button
            type="button"
            onClick={openSidebar}
            aria-label="Mở thanh điều hướng"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[#475569] hover:bg-[#F1F5F9] md:hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <h1 className="truncate font-display text-[16px] font-bold tracking-[-0.015em] text-[#0F172A] min-[400px]:text-[18px] sm:text-[20px]">
            Quản lý tài liệu
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            disabled={isRefreshing || isDocumentsLoading || isRequestsLoading}
            onClick={() => void handleRefresh()}
            title="Làm mới danh sách"
            aria-label="Làm mới danh sách"
            className={DOC_BTN_ICON_ONLY}
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? "motion-safe:animate-spin text-[#0E4DA4]" : ""}`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={() => {
              reloadSeqRef.current += 1;
              setBannerMessage(null);
              setIsUploadModalOpen(true);
            }}
            className={`${DOC_BTN_HEADER_PRIMARY} max-[375px]:w-10 max-[375px]:px-0 min-[375px]:max-sm:px-2.5`}
            aria-label="Tải tài liệu lên"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="hidden min-[375px]:inline sm:hidden">Tải lên</span>
            <span className="hidden sm:inline">Tải tài liệu</span>
          </button>
          <DocumentNotifications />
        </div>
      </header>

      {/* Hàng 2: Tabs */}
      <div className="flex h-11 shrink-0 items-stretch gap-1 border-b border-[#E2E8F0] px-4 sm:px-6">
        <button
          type="button"
          onClick={() => setActiveTab("DOCUMENTS")}
          className={`relative inline-flex items-center gap-1.5 px-3 text-[13.5px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
            activeTab === "DOCUMENTS"
              ? "text-[#0E4DA4]"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <span>Tài liệu</span>
          <span className="text-[12px] font-medium tabular-nums text-[#64748B]">
            ({documents.length})
          </span>
          {activeTab === "DOCUMENTS" && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0E4DA4]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("REQUESTS")}
          className={`relative inline-flex items-center gap-1.5 px-3 text-[13.5px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
            activeTab === "REQUESTS"
              ? "text-[#0E4DA4]"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <span>Yêu cầu đã gửi</span>
          <span className="text-[12px] font-medium tabular-nums text-[#64748B]">
            ({requests.length})
          </span>
          {activeTab === "REQUESTS" && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0E4DA4]"
            />
          )}
        </button>
      </div>

      {/* Hàng 3: Toolbar tìm kiếm & lọc cố định (khi ở tab Tài liệu) */}
      {activeTab === "DOCUMENTS" && (
        <div className="shrink-0 border-b border-[#E2E8F0] bg-white px-4 py-2.5 sm:px-6">
          <DocumentOrganizationControls
            stageFilter={stageFilter}
            onSelectStageFilter={setStageFilter}
            extraFilters={extraFilters}
            onChangeExtraFilters={setExtraFilters}
            onResetAllViewFilters={resetAllViewFilters}
            documentsForStageCounts={documentsAfterExtraFilters}
            visibleDocumentCount={visibleDocumentIds.length}
          />
        </div>
      )}

      {/* Nội dung cuộn */}
      <div
        ref={mainScrollRef}
        className="doc-thin-scrollbar min-h-0 flex-1 overflow-y-auto bg-white"
      >
        {bannerMessage && (
          <div className="px-4 pt-3 sm:px-6">
            <div
              role={bannerMessage.type === "error" ? "alert" : "status"}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-3.5 py-2 text-[13px] ${
                bannerMessage.type === "success"
                  ? "border-[#BBF7D0] bg-[#ECFDF5] text-[#047857]"
                  : bannerMessage.type === "info"
                    ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                    : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                {bannerMessage.loading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : bannerMessage.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span className="font-medium [overflow-wrap:anywhere]">
                  {bannerMessage.text}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {bannerDoc && bannerCaps && (bannerCaps.canSendAdd || bannerCaps.canResendAdd) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddModalError(null);
                      setConfirmingAdd({
                        doc: bannerDoc,
                        previousRejectedRequest: bannerCaps.previousRejectedRequest,
                      });
                    }}
                    className={DOC_BTN_COMPACT_PRIMARY}
                  >
                    <Send className="h-3 w-3" aria-hidden="true" />
                    <span>{bannerCaps.canResendAdd ? "Gửi lại" : "Gửi duyệt"}</span>
                  </button>
                )}
                {bannerMessage.retryConflict && (
                  <button
                    type="button"
                    onClick={() => void reloadAfterConflict()}
                    className="font-semibold underline cursor-pointer"
                  >
                    Thử lại
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    reloadSeqRef.current += 1;
                    setBannerMessage(null);
                  }}
                  aria-label="Đóng thông báo"
                  className="rounded p-1 text-current/70 hover:text-current cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "DOCUMENTS" && requestsError && !isRequestsLoading && (
          <div className="px-4 pt-3 sm:px-6">
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-[13px] text-[#B91C1C]"
            >
              <span>
                Không thể tải danh sách yêu cầu ({requestsError}). Tạm khóa gửi duyệt để tránh trùng lặp.
              </span>
              <button
                type="button"
                onClick={() => void fetchRequests()}
                className="font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          </div>
        )}

        {activeTab === "DOCUMENTS" ? (
          <>
            <DocumentFolderBreadcrumb rootLabel="Quản lý tài liệu" />
            {isDocumentsLoading ||
            (workspace.smartView === "NEEDS_ATTENTION" && isRequestsLoading) ? (
              <DocumentTableSkeleton role="ADVISOR" label="Đang tải danh sách tài liệu…" />
            ) : documentsError ? (
              <div className="p-4 sm:p-6">
                <div className={DOC_ERROR_STATE_CARD}>
                  <p>{documentsError}</p>
                  <button
                    type="button"
                    onClick={() => void fetchDocuments()}
                    className="mt-2 font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              </div>
            ) : workspace.smartView === "NEEDS_ATTENTION" && requestsError ? (
              <div className="p-4 sm:p-6">
                <div className={DOC_ERROR_STATE_CARD}>
                  <p>
                    Không thể xác định danh sách Cần xử lý vì lỗi tải trạng thái yêu cầu ({requestsError}).
                  </p>
                  <button
                    type="button"
                    onClick={() => void fetchRequests()}
                    className="mt-2 font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              </div>
            ) : filteredDocuments.length === 0 ? (
              <div className="p-4 sm:p-6">
                <div className={DOC_EMPTY_STATE_CARD}>
                  {documents.length === 0 ? (
                    <div className="space-y-2">
                      <p>Chưa có tài liệu nào trong kho.</p>
                      <button
                        type="button"
                        onClick={() => setIsUploadModalOpen(true)}
                        className={DOC_BTN_HEADER_PRIMARY}
                      >
                        <Plus className="h-4 w-4" />
                        <span>Tải tài liệu đầu tiên</span>
                      </button>
                    </div>
                  ) : workspace.activeFolder &&
                    stageFilter === "ALL" &&
                    !workspace.query.trim() &&
                    extraFilters.format === "ALL" &&
                    extraFilters.download === "ALL" ? (
                    <>
                      <p>Thư mục “{workspace.activeFolder.name}” chưa có tài liệu.</p>
                      <button
                        type="button"
                        className="mt-2 font-medium text-[#0E4DA4] hover:underline cursor-pointer"
                        onClick={resetAllViewFilters}
                      >
                        Xem tất cả tài liệu
                      </button>
                    </>
                  ) : workspace.query.trim() ? (
                    <>
                      <p>Không tìm thấy tài liệu phù hợp với từ khóa “{workspace.query.trim()}”.</p>
                      <button
                        type="button"
                        className="mt-2 font-medium text-[#0E4DA4] hover:underline cursor-pointer"
                        onClick={resetAllViewFilters}
                      >
                        Xóa tìm kiếm
                      </button>
                    </>
                  ) : (
                    <>
                      <p>Không tìm thấy tài liệu phù hợp với điều kiện lọc hiện tại.</p>
                      <button
                        type="button"
                        className="mt-2 font-medium text-[#0E4DA4] hover:underline cursor-pointer"
                        onClick={resetAllViewFilters}
                      >
                        Xóa bộ lọc
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <>
                <DocumentMobileSelectionBar
                  visibleIds={visibleDocumentIds}
                  selectedCount={selectedDocumentIds.length}
                />

                {/* Mobile list (< @4xl) — vạch ngăn mảnh, 2-3 dòng gọn */}
                <div
                  className="divide-y divide-[#E2E8F0] border-b border-[#E2E8F0] bg-white @4xl:hidden"
                >
                  {filteredDocuments.map((doc) => {
                    const hasDuplicateTitle = duplicateTitles.has(
                      doc.title.trim().toLowerCase()
                    );
                    const hasFolders = workspace.foldersByDocId.has(doc.documentId);
                    const summary = summarizeDocumentRequests(
                      requests,
                      doc.documentId
                    );
                    const primaryAction = renderDraftPrimaryButton(doc, true);
                    const rowMenuItems = buildRowActionItems(doc);
                    const isSelected = workspace.selected.has(doc.documentId);

                    return (
                      <div
                        key={doc.documentId}
                        className={`px-4 py-3 space-y-1.5 transition-colors duration-150 ${
                          isSelected ? "bg-[#EFF6FF]/75" : "bg-white"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="pt-0.5">
                            <DocumentRowSelectSlot doc={doc} variant="mobile" />
                          </div>
                          <button
                            type="button"
                            onClick={() => setQuickInfoDocId(doc.documentId)}
                            className="line-clamp-2 min-w-0 flex-1 self-start text-left text-[14px] font-medium leading-[20px] text-[#0F172A] hover:text-[#0E4DA4] [overflow-wrap:anywhere] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-[4px]"
                          >
                            {doc.title}
                          </button>
                          <div className="-mr-1.5 -mt-1 shrink-0">
                            <DocumentRowActionsMenu
                              documentTitle={doc.title}
                              items={rowMenuItems}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-9 text-[12.5px] leading-[18px] text-[#64748B]">
                          <span className="font-medium text-[#475569]">
                            {isPdfDocument(doc.originalFilename, doc.mimeType)
                              ? "PDF"
                              : "DOCX"}
                          </span>
                          <span>·</span>
                          <span className="tabular-nums">{formatFileSizeCompact(doc.sizeBytes)}</span>
                          {hasFolders && (
                            <>
                              <span>·</span>
                              <DocumentFolderBadges docId={doc.documentId} maxVisible={1} inline />
                            </>
                          )}
                          <span>·</span>
                          <span className="tabular-nums">{formatDateVi(doc.createdAt)}</span>
                          {!doc.allowDownload && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5 text-[#475569]">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                Hạn chế tải
                              </span>
                            </>
                          )}
                        </div>

                        {hasDuplicateTitle && (
                          <p className="truncate pl-9 font-mono text-[11.5px] text-[#64748B]" title={doc.originalFilename}>
                            {formatDistinguishingFilename(doc.originalFilename, 38)}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pl-9 pt-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <DocumentUnifiedStatusBadge
                              lifecycleStatus={doc.lifecycleStatus}
                              ragStatus={doc.ragStatus}
                            />
                            {isRequestsLoading ? (
                              <span className="text-[11.5px] text-[#64748B]">Đang kiểm tra…</span>
                            ) : requestsError ? (
                              <span className="text-[11.5px] text-[#B91C1C]">Không rõ trạng thái</span>
                            ) : summary.displayRequest ? (
                              <ReviewResult
                                request={summary.displayRequest}
                                onOpen={() => setQuickInfoDocId(doc.documentId)}
                              />
                            ) : isOwnUnindexedDraft(doc) ? (
                              <span className="text-[11.5px] text-[#64748B]">Chưa gửi</span>
                            ) : null}
                          </div>
                          {primaryAction && <div className="shrink-0">{primaryAction}</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= @4xl) — tràn biên phẳng, đầu cột bám sticky top-0 */}
                <div
                  className={`hidden @4xl:block ${
                    selectedDocumentIds.length > 0 ? "pb-24" : ""
                  }`}
                >
                  <table className="w-full table-fixed border-b border-[#E2E8F0] text-left text-[13.5px]">
                    <thead className={DOC_TABLE_HEAD}>
                      <tr>
                        <th className={`${DOC_TABLE_HEAD_CELL} pl-6`}>
                          <DocumentTableSelectionHeader
                            visibleIds={visibleDocumentIds}
                            selectedCount={selectedDocumentIds.length}
                          />
                        </th>
                        <th className={`w-[144px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                          Trạng thái
                        </th>
                        <th className={`w-[176px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                          Xét duyệt
                        </th>
                        <th className={`w-[100px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                          Ngày tạo
                        </th>
                        <th className={`w-[164px] ${DOC_TABLE_HEAD_CELL} pr-6 text-right whitespace-nowrap`}>
                          <span className="sr-only">Thao tác</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className={DOC_TABLE_BODY}>
                      {filteredDocuments.map((doc) => {
                        const hasDuplicateTitle = duplicateTitles.has(
                          doc.title.trim().toLowerCase()
                        );
                        const hasFolders = workspace.foldersByDocId.has(
                          doc.documentId
                        );
                        const primaryAction = renderDraftPrimaryButton(doc);
                        const rowMenuItems = buildRowActionItems(doc);
                        const isSelected = workspace.selected.has(doc.documentId);

                        return (
                          <tr
                            key={doc.documentId}
                            className={isSelected ? DOC_TABLE_ROW_SELECTED : DOC_TABLE_ROW}
                          >
                            <td className={`${DOC_TABLE_CELL} h-[64px] min-w-0 pl-6 align-middle`}>
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="pt-0.5">
                                  <DocumentRowSelectSlot doc={doc} variant="desktop" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <button
                                    type="button"
                                    title={doc.title}
                                    onClick={() => setQuickInfoDocId(doc.documentId)}
                                    className="block max-w-full truncate text-left text-[14px] font-medium leading-[20px] text-[#0F172A] hover:text-[#0E4DA4] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-[4px]"
                                  >
                                    {doc.title}
                                  </button>
                                  <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] leading-[18px] text-[#64748B]">
                                    <span className="shrink-0 font-medium text-[#475569]">
                                      {isPdfDocument(doc.originalFilename, doc.mimeType)
                                        ? "PDF"
                                        : "DOCX"}
                                    </span>
                                    <span className="shrink-0 whitespace-nowrap tabular-nums">
                                      {formatFileSizeCompact(doc.sizeBytes)}
                                    </span>
                                    {hasFolders && (
                                      <>
                                        <DocumentFolderBadges
                                          docId={doc.documentId}
                                          maxVisible={1}
                                          inline
                                        />
                                      </>
                                    )}
                                    {hasDuplicateTitle && (
                                      <>
                                        <span
                                          title={doc.originalFilename}
                                          className="min-w-0 max-w-full truncate font-mono text-[11.5px] text-[#64748B]"
                                        >
                                          {formatDistinguishingFilename(doc.originalFilename, 30)}
                                        </span>
                                      </>
                                    )}
                                    {hasDuplicateTitle && !isOwnedByCurrentAdvisor(doc) && doc.uploadedByName && (
                                      <>
                                        <span className="shrink-0 truncate max-w-[120px]">
                                          {doc.uploadedByName}
                                        </span>
                                      </>
                                    )}
                                    {!doc.allowDownload && (
                                      <>
                                        <span
                                          title="Hạn chế tải tệp gốc"
                                          aria-label="Hạn chế tải tệp gốc"
                                          className="inline-flex shrink-0 items-center text-[#64748B]"
                                        >
                                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className={`${DOC_TABLE_CELL} align-middle whitespace-nowrap`}>
                              <DocumentUnifiedStatusBadge
                                lifecycleStatus={doc.lifecycleStatus}
                                ragStatus={doc.ragStatus}
                                tooltip={
                                  doc.lifecycleStatus === "DRAFT" &&
                                  doc.ragStatus === "FAILED"
                                    ? "Chờ Quản trị viên xử lý lại"
                                    : undefined
                                }
                              />
                            </td>

                            <td className={`${DOC_TABLE_CELL} min-w-0 align-middle`}>
                              {renderRequestCell(doc)}
                            </td>

                            <td className={`${DOC_TABLE_CELL} align-middle text-[12.5px] text-[#64748B] tabular-nums whitespace-nowrap`}>
                              {formatDateVi(doc.createdAt)}
                            </td>

                            <td className={`${DOC_TABLE_CELL} pr-6 align-middle text-right whitespace-nowrap`}>
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {primaryAction}
                                <DocumentRowActionsMenu
                                  documentTitle={doc.title}
                                  items={rowMenuItems}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <DocumentBulkActionBar selectedIds={selectedDocumentIds} />
              </>
            )}
          </>
        ) : isRequestsLoading ? (
          <DocumentTableSkeleton role="ADVISOR" rows={5} label="Đang tải danh sách yêu cầu…" />
        ) : requestsError ? (
          <div className="p-4 sm:p-6">
            <div className={DOC_ERROR_STATE_CARD}>
              <p>{requestsError}</p>
              <button
                type="button"
                onClick={() => void fetchRequests()}
                className="mt-2 font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          </div>
        ) : requests.length === 0 ? (
          <div className="p-4 sm:p-6">
            <div className={DOC_EMPTY_STATE_CARD}>
              Chưa có yêu cầu nào được gửi.
            </div>
          </div>
        ) : (
          <>
            {/* Mobile Requests list */}
            <div className="divide-y divide-[#E2E8F0] border-b border-[#E2E8F0] bg-white @4xl:hidden">
              {sortedRequests.map((req) => {
                const { doc, isDraftRemoved, canActOnRejectedAdd, canResend } = getRequestActions(req);
                const isExpanded = expandedRequestIds.has(req.id);
                const detailId = `mobile-request-detail-${req.id}`;

                return (
                  <div key={req.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 flex-1 text-[14px] font-semibold leading-snug text-[#0F172A] [overflow-wrap:anywhere]">
                        {req.documentTitle}
                      </p>
                      <DocumentRequestTypeBadge type={req.requestType} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <DocumentRequestStatusBadge status={req.status} />
                        {isDraftRemoved && (
                          <span className="rounded-[4px] border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[11px] font-medium text-[#64748B]">
                            Bản nháp đã xóa
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] text-[#64748B] tabular-nums">
                        {formatSentTime(req)}
                      </span>
                    </div>

                    {req.status === "REJECTED" && req.rejectionReason && (
                      <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12.5px] text-[#991B1B] [overflow-wrap:anywhere]">
                        <span className="font-semibold">Lý do từ chối: </span>
                        {req.rejectionReason}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      {canActOnRejectedAdd && doc && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setUpdateModalError(null);
                              setEditingUpdateDoc(doc);
                            }}
                            className={DOC_BTN_ROW_NEUTRAL}
                          >
                            Sửa bản nháp
                          </button>
                          {canResend && (
                            <button
                              type="button"
                              onClick={() => {
                                setAddModalError(null);
                                setConfirmingAdd({
                                  doc,
                                  previousRejectedRequest: req,
                                });
                              }}
                              className={DOC_BTN_ROW_NEUTRAL}
                            >
                              Gửi lại
                            </button>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={detailId}
                        onClick={() => toggleRequestDetail(req.id)}
                        className={`${DOC_BTN_ROW_NEUTRAL} ml-auto`}
                      >
                        <span>{isExpanded ? "Thu gọn" : "Chi tiết"}</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform duration-150 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    {isExpanded && (
                      <dl
                        id={detailId}
                        className="grid grid-cols-1 gap-y-1.5 border-t border-[#E2E8F0] pt-2.5 text-[12.5px] text-[#475569]"
                      >
                        {doc?.originalFilename && (
                          <div>
                            <dt className="text-[#64748B]">Tên tệp</dt>
                            <dd className="font-mono text-[#0F172A] break-all">
                              {doc.originalFilename}
                            </dd>
                          </div>
                        )}
                        <div>
                          <dt className="text-[#64748B]">Thời điểm gửi</dt>
                          <dd className="font-medium text-[#0F172A] tabular-nums">
                            {formatDateTimeVi(req.createdAt)}
                          </dd>
                        </div>
                        {req.reviewedByName && (
                          <div>
                            <dt className="text-[#64748B]">Người xét duyệt</dt>
                            <dd className="font-medium text-[#0F172A]">
                              {req.reviewedByName}
                            </dd>
                          </div>
                        )}
                        {req.reviewedAt && (
                          <div>
                            <dt className="text-[#64748B]">Thời điểm xử lý</dt>
                            <dd className="font-medium text-[#0F172A] tabular-nums">
                              {formatDateTimeVi(req.reviewedAt)}
                            </dd>
                          </div>
                        )}
                        {req.status === "REJECTED" && req.requestType === "DELETE" && (
                          <p className="text-[12px] text-[#64748B]">
                            Tài liệu vẫn đang sử dụng trong kho tri thức.
                          </p>
                        )}
                      </dl>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Requests Table */}
            <div className="hidden @4xl:block">
              <table className="w-full table-fixed border-b border-[#E2E8F0] text-left text-[13.5px]">
                <thead className={DOC_TABLE_HEAD}>
                  <tr>
                    <th className={`w-[144px] ${DOC_TABLE_HEAD_CELL} pl-6 whitespace-nowrap`}>
                      Loại yêu cầu
                    </th>
                    <th className={DOC_TABLE_HEAD_CELL}>Tài liệu</th>
                    <th className={`w-[132px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                      Thời điểm gửi
                    </th>
                    <th className={`w-[240px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                      Kết quả xét duyệt
                    </th>
                    <th className={`w-[244px] ${DOC_TABLE_HEAD_CELL} pr-6 text-right whitespace-nowrap`}>
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className={DOC_TABLE_BODY}>
                  {sortedRequests.map((req) => {
                    const { doc, isDraftRemoved, canActOnRejectedAdd, canResend } = getRequestActions(req);
                    const isExpanded = expandedRequestIds.has(req.id);
                    const detailId = `request-detail-${req.id}`;

                    return (
                      <Fragment key={req.id}>
                        <tr className={DOC_TABLE_ROW}>
                          <td className={`${DOC_TABLE_CELL} pl-6 align-top whitespace-nowrap`}>
                            <DocumentRequestTypeBadge type={req.requestType} />
                          </td>
                          <td className={`${DOC_TABLE_CELL} min-w-0 align-top`}>
                            <p
                              className="text-[14px] font-semibold text-[#0F172A] [overflow-wrap:anywhere]"
                              title={req.documentTitle}
                            >
                              {req.documentTitle}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-[#64748B]">
                              {doc?.originalFilename ? (
                                <span className="truncate font-mono text-[11.5px]">
                                  {doc.originalFilename}
                                </span>
                              ) : isDraftRemoved ? (
                                <span className="rounded-[4px] border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[11px] font-medium text-[#64748B]">
                                  Bản nháp đã xóa
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className={`${DOC_TABLE_CELL} align-top text-[12.5px] text-[#64748B] tabular-nums whitespace-nowrap`}>
                            {formatSentTime(req)}
                          </td>
                          <td className={`${DOC_TABLE_CELL} align-top`}>
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <DocumentRequestStatusBadge status={req.status} />
                                {req.reviewedByName && (
                                  <span className="text-[12px] text-[#64748B]">
                                    · {req.reviewedByName}
                                  </span>
                                )}
                              </div>
                              {req.reviewedAt && (
                                <p className="text-[11.5px] text-[#64748B] tabular-nums">
                                  {formatDateTimeVi(req.reviewedAt)}
                                </p>
                              )}
                              {req.status === "REJECTED" && req.rejectionReason && (
                                <p
                                  className="line-clamp-2 text-[12.5px] leading-relaxed text-[#991B1B] [overflow-wrap:anywhere]"
                                  title={req.rejectionReason}
                                >
                                  <span className="font-semibold">Lý do: </span>
                                  {req.rejectionReason}
                                </p>
                              )}
                              {req.status === "REJECTED" &&
                                req.requestType === "DELETE" && (
                                  <p className="text-[11.5px] text-[#64748B]">
                                    Tài liệu vẫn đang sử dụng.
                                  </p>
                                )}
                            </div>
                          </td>
                          <td className={`${DOC_TABLE_CELL} pr-6 align-top text-right whitespace-nowrap`}>
                            <div className="inline-flex items-center justify-end gap-1">
                              {canActOnRejectedAdd && doc && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setUpdateModalError(null);
                                      setEditingUpdateDoc(doc);
                                    }}
                                    className={DOC_BTN_ROW_ACTION_PRIMARY}
                                  >
                                    Sửa bản nháp
                                  </button>
                                  {canResend && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAddModalError(null);
                                        setConfirmingAdd({
                                          doc,
                                          previousRejectedRequest: req,
                                        });
                                      }}
                                      className={DOC_BTN_ROW_ACTION_PRIMARY}
                                    >
                                      Gửi lại
                                    </button>
                                  )}
                                </>
                              )}
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                aria-controls={detailId}
                                onClick={() => toggleRequestDetail(req.id)}
                                className={DOC_BTN_ROW_NEUTRAL}
                              >
                                <span>{isExpanded ? "Thu gọn" : "Chi tiết"}</span>
                                <ChevronDown
                                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                                    isExpanded ? "rotate-180" : ""
                                  }`}
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr id={detailId} className="bg-[#F8FAFC]">
                            <td colSpan={5} className="px-6 py-3.5">
                              <div className="flex flex-wrap items-start justify-between gap-4 text-[13px]">
                                <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-[140px_1fr]">
                                  <dt className="text-[#64748B]">Thời điểm gửi</dt>
                                  <dd className="text-[#0F172A] tabular-nums">
                                    {formatDateTimeVi(req.createdAt)}
                                  </dd>
                                  {req.reviewedByName && (
                                    <>
                                      <dt className="text-[#64748B]">Người xét duyệt</dt>
                                      <dd className="font-semibold text-[#0F172A]">
                                        {req.reviewedByName}
                                      </dd>
                                    </>
                                  )}
                                  {req.reviewedAt && (
                                    <>
                                      <dt className="text-[#64748B]">Thời điểm xử lý</dt>
                                      <dd className="text-[#0F172A] tabular-nums">
                                        {formatDateTimeVi(req.reviewedAt)}
                                      </dd>
                                    </>
                                  )}
                                  {req.status === "REJECTED" && req.rejectionReason && (
                                    <>
                                      <dt className="text-[#64748B]">Lý do từ chối</dt>
                                      <dd className="whitespace-pre-wrap text-[#991B1B] [overflow-wrap:anywhere]">
                                        {req.rejectionReason}
                                      </dd>
                                    </>
                                  )}
                                </dl>
                                {canActOnRejectedAdd && doc && (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setUpdateModalError(null);
                                        setEditingUpdateDoc(doc);
                                      }}
                                      className={DOC_BTN_ROW_NEUTRAL}
                                    >
                                      Sửa bản nháp
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Quick Info Panel bên phải */}
      <DocumentQuickInfoDrawer
        open={Boolean(quickInfoDocument)}
        role="ADVISOR"
        document={quickInfoDocument}
        latestRequest={quickInfoSummary?.displayRequest ?? null}
        isOwnedByCurrentAdvisor={
          quickInfoDocument ? isOwnedByCurrentAdvisor(quickInfoDocument) : false
        }
        canOpenFullContent={
          quickInfoDocument ? canOpenFullContent(quickInfoDocument) : false
        }
        canEditDraft={quickInfoDraftCaps?.canEdit}
        canSendAddRequest={quickInfoDraftCaps?.canSendAdd}
        canResendAddRequest={quickInfoDraftCaps?.canResendAdd}
        preferEditOverResend={Boolean(
          quickInfoDocument &&
            quickInfoDraftCaps?.previousRejectedRequest &&
            !recentlySavedDraftIds.has(quickInfoDocument.documentId)
        )}
        canDeleteDraft={quickInfoDraftCaps?.canDelete}
        canRequestDiscontinuation={
          quickInfoDocument ? canRequestDiscontinuation(quickInfoDocument) : false
        }
        onClose={() => setQuickInfoDocId(null)}
        onOpenFullContent={() => {
          if (quickInfoDocument) {
            setViewingDocumentId(quickInfoDocument.documentId);
          }
        }}
        onEditDraft={() => {
          if (quickInfoDocument) {
            setUpdateModalError(null);
            setEditingUpdateDoc(quickInfoDocument);
          }
        }}
        onSendAddRequest={() => {
          if (quickInfoDocument) {
            setAddModalError(null);
            setConfirmingAdd({
              doc: quickInfoDocument,
              previousRejectedRequest:
                quickInfoDraftCaps?.previousRejectedRequest ?? null,
            });
          }
        }}
        onDeleteDraft={() => {
          if (quickInfoDocument) {
            setDeleteModalError(null);
            setConfirmingDeleteDoc(quickInfoDocument);
          }
        }}
        onRequestDiscontinuation={() => {
          if (quickInfoDocument) {
            setDeleteModalError(null);
            setConfirmingDeleteDoc(quickInfoDocument);
          }
        }}
      />

      {/* Row folder assignment popover / bottom sheet */}
      {rowFolderTarget && (
        <FolderAssignSheet
          doc={rowFolderTarget.doc}
          open={true}
          anchorEl={rowFolderTarget.anchorEl}
          onClose={() => setRowFolderTarget(null)}
        />
      )}

      {/* Drawer Upload */}
      <DocumentUploadModal
        open={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploadSuccess={handleUploadSuccess}
      />

      {/* Modal Xác nhận Gửi / Gửi lại yêu cầu Thêm mới */}
      {confirmingAdd && (
        <ConfirmAddRequestModal
          key={confirmingAdd.doc.documentId}
          doc={confirmingAdd.doc}
          previousRejectedRequest={confirmingAdd.previousRejectedRequest}
          isSubmitting={isSubmittingAdd}
          errorMessage={addModalError}
          onClose={() => {
            if (!isSubmittingAdd) {
              setConfirmingAdd(null);
              setAddModalError(null);
            }
          }}
          onConfirm={() => void handleConfirmSendAddRequest()}
        />
      )}

      {/* Drawer Sửa bản nháp */}
      <DocumentUpdateRequestModal
        open={editingUpdateDoc !== null}
        document={editingUpdateDoc}
        isSubmitting={isSubmittingUpdate}
        errorMessage={updateModalError}
        onClose={() => {
          if (!isSubmittingUpdate) {
            setEditingUpdateDoc(null);
            setUpdateModalError(null);
          }
        }}
        onSubmit={handleSaveDraft}
      />

      {/* Modal Xóa bản nháp / Ngừng sử dụng */}
      <DocumentDeleteRequestModal
        open={confirmingDeleteDoc !== null}
        document={confirmingDeleteDoc}
        isSubmitting={isSubmittingDelete}
        errorMessage={deleteModalError}
        onClose={() => {
          if (!isSubmittingDelete) {
            setConfirmingDeleteDoc(null);
            setDeleteModalError(null);
          }
        }}
        onConfirm={handleConfirmSendDeleteRequest}
      />

      {/* Full-screen Viewer nội dung tài liệu */}
      <DocumentReviewModal
        open={viewingDocumentId !== null}
        request={null}
        document={activeViewingDocument}
        isDocumentLoading={isDocumentsLoading}
        documentLoadError={documentsError}
        onRetryLoadDocument={() => void fetchDocuments()}
        lockProcessingAndFailedContent={true}
        onAccessForbidden={handleViewerAccessForbidden}
        onRequestDiscontinuation={
          activeViewingDocument && canRequestDiscontinuation(activeViewingDocument)
            ? () => {
                setViewingDocumentId(null);
                setDeleteModalError(null);
                setConfirmingDeleteDoc(activeViewingDocument);
              }
            : undefined
        }
        onClose={() => setViewingDocumentId(null)}
      />
    </div>
  );
}
