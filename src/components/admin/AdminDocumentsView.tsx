import { DocumentOrganizationControls } from "@/components/documents/DocumentOrganizationControls";
import {
  DocumentFolderAssignButton,
  DocumentFolderBadges,
  DocumentSelectAllCheckbox,
  DocumentSelection,
} from "@/components/documents/DocumentFolderActions";
import { DocumentBulkActionBar } from "@/components/documents/DocumentBulkActionBar";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/router";
import { motion, useReducedMotion } from "framer-motion";
import {
  X,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  Lock,
  RefreshCw,
} from "@/components/icons/hugeicons";
import { useAuth } from "@/contexts/AuthContext";
import { DocumentReviewModal } from "@/components/documents/DocumentReviewModal";
import { DocumentChangeReviewModal } from "@/components/documents/DocumentChangeReviewModal";
import {
  DocumentPipelineBar,
  matchesDocumentStageFilter,
  type DocumentStageFilter,
} from "@/components/documents/DocumentPipelineBar";
import {
  DocumentFormatBadge,
  DocumentRequestTypeBadge,
  DocumentUnifiedStatusBadge,
  formatDateVi,
  isTitleDuplicateOfFilename,
} from "@/components/documents/DocumentStatusBadges";
import { documentService } from "@/services/document.service";
import { ApiClientError } from "@/lib/api/api-error";
import type {
  DocumentItem,
  DocumentRagRequestResponse,
} from "@/types/document";
import { formatFileSize, validateDocumentDescription } from "@/validations/document.validation";
import {
  DOC_BTN_HEADER_SECONDARY,
  DOC_BTN_MOBILE_MODIFIER,
  DOC_BTN_ROW_NEUTRAL,
  DOC_BTN_ROW_PRIMARY,
  DOC_CARD_SURFACE,
  DOC_EMPTY_STATE_CARD,
  DOC_ERROR_STATE_CARD,
  DOC_MOBILE_CARD,
  DOC_TABLE_BODY,
  DOC_TABLE_CELL,
  DOC_TABLE_HEAD,
  DOC_TABLE_HEAD_CELL,
  DOC_TABLE_ROW,
} from "@/components/documents/documentTableStyles";

type AdminDocTab = "REPOSITORY" | "PENDING_REQUESTS";

type ReviewTarget =
  | { type: "REQUEST"; request: DocumentRagRequestResponse }
  | { type: "DOCUMENT"; documentId: string };

export function AdminDocumentsView() {
  const { user } = useAuth();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const activeTab: AdminDocTab =
    router.query.tab === "requests" ? "PENDING_REQUESTS" : "REPOSITORY";

  const pendingRequestId = useRef<string | null>(null);
  const setActiveTab = useCallback((tab: AdminDocTab) => {
    pendingRequestId.current = null;
    const query = { ...router.query };
    delete query.requestId;
    if (tab === "PENDING_REQUESTS") {
      query.tab = "requests";
    } else {
      query.tab = "repository";
    }
    void router.push({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
  }, [router]);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [requests, setRequests] = useState<DocumentRagRequestResponse[]>([]);
  const [isDocumentsLoading, setIsDocumentsLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [isRequestsLoading, setIsRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const retryingRef = useRef(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const [stageFilter, setStageFilter] = useState<DocumentStageFilter>("ALL");

  const [bannerMessage, setBannerMessage] = useState<{
    text: string;
    type: "info" | "success" | "error";
    loading?: boolean;
    retryConflict?: boolean;
  } | null>(null);

  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [submittingAction, setSubmittingAction] = useState<
    "APPROVE" | "REJECT" | null
  >(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const submittingDecisionRef = useRef(false);
  const isMountedRef = useRef(true);
  const reloadSeqRef = useRef(0);
  const workspace = useDocumentWorkspace();
  const { reloadFolders, syncViewSnapshot } = workspace;

  const documentsSeq = useRef(0);
  const requestsSeq = useRef(0);

  const fetchDocuments = useCallback(async (): Promise<boolean> => {
    const seq = ++documentsSeq.current;
    try {
      setIsDocumentsLoading(true);
      setDocumentsError(null);
      const data = await documentService.getDocuments();
      if (seq !== documentsSeq.current) return false;
      setDocuments(data);
      return true;
    } catch (err: unknown) {
      if (seq !== documentsSeq.current) return false;
      if (err instanceof ApiClientError) {
        setDocumentsError(err.message);
      } else {
        setDocumentsError("Không thể tải kho tài liệu.");
      }
      return false;
    } finally {
      if (seq === documentsSeq.current) setIsDocumentsLoading(false);
    }
  }, []);

  const fetchPendingRequests = useCallback(async (): Promise<boolean> => {
    const seq = ++requestsSeq.current;
    try {
      setIsRequestsLoading(true);
      setRequestsError(null);
      const data = await documentService.getPendingRequests();
      if (seq !== requestsSeq.current || !isMountedRef.current) return false;
      setRequests(data);
      const id = pendingRequestId.current;
      if (id) {
        pendingRequestId.current = null;
        const request = data.find((item) => item.id === id);
        setDecisionError(null);
        setReviewTarget(request ? { type: "REQUEST", request } : null);
        setBannerMessage(request ? null : {
          text: "Yêu cầu đã được xử lý hoặc không còn trong danh sách chờ duyệt.",
          type: "info",
        });
        void router.replace({ pathname: router.pathname, query: { tab: "requests" } }, undefined, { shallow: true });
      }
      return true;
    } catch (err: unknown) {
      if (seq !== requestsSeq.current) return false;
      if (err instanceof ApiClientError) {
        setRequestsError(err.message);
      } else {
        setRequestsError("Không thể tải danh sách yêu cầu chờ duyệt.");
      }
      return false;
    } finally {
      if (seq === requestsSeq.current) setIsRequestsLoading(false);
    }
  }, [router]);

  const reloadAfterConflict = useCallback(async () => {
    const seq = ++reloadSeqRef.current;
    setBannerMessage({
      text: "Yêu cầu đã thay đổi. Đang tải lại danh sách…",
      type: "info",
      loading: true,
    });
    const [reqOk, docOk] = await Promise.all([
      fetchPendingRequests(),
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
  }, [fetchDocuments, fetchPendingRequests]);

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    reloadFolders();
    try {
      await Promise.all([fetchDocuments(), fetchPendingRequests()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchDocuments, fetchPendingRequests, isRefreshing, reloadFolders]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const hasLoaded = useRef(false);
  const requestId = router.query.requestId;
  useEffect(() => {
    if (!router.isReady || (!requestId && hasLoaded.current)) return;
    hasLoaded.current = true;
    pendingRequestId.current = typeof requestId === "string" ? requestId : null;
    void fetchDocuments();
    void fetchPendingRequests();
  }, [router.isReady, requestId, fetchDocuments, fetchPendingRequests]);

  useEffect(() => {
    if (
      !router.isReady ||
      router.query.tab ||
      isRequestsLoading ||
      requestsError
    ) {
      return;
    }

    void router.replace(
      {
        pathname: router.pathname,
        query: {
          ...router.query,
          tab: requests.length > 0 ? "requests" : "repository",
        },
      },
      undefined,
      { shallow: true }
    );
  }, [router, isRequestsLoading, requestsError, requests.length]);

  const documentMap = useMemo(() => {
    const map = new Map<string, DocumentItem>();
    for (const doc of documents) {
      map.set(doc.documentId, doc);
    }
    return map;
  }, [documents]);

  const ensureRepositoryTab = useCallback(() => {
    setActiveTab("REPOSITORY");
  }, [setActiveTab]);

  useEffect(() => {
    syncViewSnapshot({
      documents,
      currentUserId: user?.id,
      currentUserEmail: user?.email,
      onEnsureDocumentsTab: ensureRepositoryTab,
    });
  }, [syncViewSnapshot, documents, user?.id, user?.email, ensureRepositoryTab]);

  const filteredDocuments = useMemo(
    () => workspace.scopedDocuments.filter((doc) => matchesDocumentStageFilter(doc, stageFilter)),
    [workspace.scopedDocuments, stageFilter]
  );
  const visibleDocumentIds = useMemo(
    () => filteredDocuments.map((doc) => doc.documentId),
    [filteredDocuments]
  );
  const selectedDocumentIds = useMemo(
    () => visibleDocumentIds.filter((id) => workspace.selected.has(id)),
    [visibleDocumentIds, workspace.selected]
  );

  if (user && user.role !== "ADMIN") {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-5 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-red-600" />
        <h2 className="mt-2 text-sm font-semibold text-red-800">
          Không có quyền truy cập
        </h2>
        <p className="mt-1 text-xs text-red-600">
          Trang này chỉ dành cho tài khoản Quản trị viên.
        </p>
      </div>
    );
  }

  const handleOpenRequestReview = (req: DocumentRagRequestResponse) => {
    setDecisionError(null);
    setReviewTarget({ type: "REQUEST", request: req });
  };

  const handleOpenDocumentView = (doc: DocumentItem) => {
    setDecisionError(null);
    setReviewTarget({ type: "DOCUMENT", documentId: doc.documentId });
  };

  const handleReviewConflict = async () => {
    setReviewTarget(null);
    setDecisionError(null);
    await reloadAfterConflict();
  };

  const renderRetryRag = (doc: DocumentItem, fullWidth = false) => {
    if (doc.lifecycleStatus !== "DRAFT" || doc.ragStatus !== "FAILED") return null;

    return (
      <button
        type="button"
        disabled={isRetrying}
        onClick={async () => {
          if (retryingRef.current) return;
          retryingRef.current = true;
          setIsRetrying(true);
          try {
            await documentService.retryRag(doc.documentId);
            setBannerMessage({ text: "Đã yêu cầu xử lý lại tài liệu.", type: "success" });
            await fetchDocuments();
          } catch (error) {
            if (error instanceof ApiClientError && error.status === 409) {
              await reloadAfterConflict();
            } else {
              setBannerMessage({ text: "Không thể xử lý lại tài liệu.", type: "error" });
            }
          } finally {
            retryingRef.current = false;
            setIsRetrying(false);
          }
        }}
        className={`${DOC_BTN_ROW_NEUTRAL} ${fullWidth ? DOC_BTN_MOBILE_MODIFIER : ""}`}
      >
        Xử lý lại
      </button>
    );
  };

  const handleApproveRequest = async (req: DocumentRagRequestResponse) => {
    const targetDoc = documentMap.get(req.documentId);
    const effectiveLifecycle =
      targetDoc?.lifecycleStatus ?? req.documentLifecycleStatus;
    const isEligibleForApproval =
      req.requestType === "ADD"
        ? Boolean(
            targetDoc &&
              targetDoc.lifecycleStatus === "DRAFT" &&
              targetDoc.ragStatus === "NOT_INDEXED" &&
              !validateDocumentDescription(targetDoc.description)
          )
        : req.requestType === "DELETE" &&
          effectiveLifecycle === "ACTIVE" &&
          (targetDoc?.ragStatus ?? req.documentRagStatus) === "READY";
    if (
      submittingDecisionRef.current ||
      req.status !== "PENDING" ||
      isDocumentsLoading ||
      Boolean(documentsError) ||
      !isEligibleForApproval
    ) {
      return;
    }

    submittingDecisionRef.current = true;
    setSubmittingAction("APPROVE");
    setDecisionError(null);
    reloadSeqRef.current += 1;
    setBannerMessage(null);

    try {
      await documentService.approveRequest(req.id);
      if (req.requestType === "DELETE") {
        documentService.evictDocumentPreviewCache(req.documentId);
      }
      setReviewTarget(null);
      const successText =
        req.requestType === "DELETE"
            ? `Đã duyệt yêu cầu ngừng sử dụng tài liệu "${req.documentTitle}". Tài liệu đã chuyển sang Lưu trữ.`
            : "Đã duyệt yêu cầu. Tài liệu đang được xử lý để Chatbot sử dụng.";
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: successText,
        type: "success",
      });
      await Promise.all([fetchPendingRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          if (req.requestType === "DELETE") {
            documentService.evictDocumentPreviewCache(req.documentId);
          }
          setReviewTarget(null);
          await reloadAfterConflict();
        } else if (err.status === 403) {
          setDecisionError(
            "Bạn không có quyền quản trị viên để duyệt yêu cầu."
          );
        } else if (err.status === 404) {
          setDecisionError("Không tìm thấy yêu cầu xét duyệt.");
        } else {
          setDecisionError(err.message || "Duyệt yêu cầu thất bại.");
        }
      } else {
        setDecisionError("Đã xảy ra lỗi khi duyệt yêu cầu.");
      }
    } finally {
      submittingDecisionRef.current = false;
      setSubmittingAction(null);
    }
  };

  const handleRejectRequest = async (
    req: DocumentRagRequestResponse,
    reason: string
  ) => {
    if (submittingDecisionRef.current || req.status !== "PENDING") return;

    const cleanReason = reason.trim();
    if (!cleanReason) {
      setDecisionError("Vui lòng nhập lý do từ chối.");
      return;
    }

    submittingDecisionRef.current = true;
    setSubmittingAction("REJECT");
    setDecisionError(null);
    reloadSeqRef.current += 1;
    setBannerMessage(null);

    try {
      await documentService.rejectRequest(req.id, cleanReason);
      setReviewTarget(null);
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: `Đã từ chối yêu cầu cho tài liệu "${req.documentTitle}".`,
        type: "success",
      });
      await Promise.all([fetchPendingRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setReviewTarget(null);
          await reloadAfterConflict();
        } else if (err.status === 400) {
          setDecisionError("Lý do từ chối không được để trống.");
        } else if (err.status === 403) {
          setDecisionError(
            "Bạn không có quyền quản trị viên để từ chối yêu cầu."
          );
        } else if (err.status === 404) {
          setDecisionError("Không tìm thấy yêu cầu xét duyệt.");
        } else {
          setDecisionError(
            err.message || "Từ chối yêu cầu thất bại. Vui lòng thử lại."
          );
        }
      } else {
        setDecisionError("Đã xảy ra lỗi khi từ chối yêu cầu.");
      }
    } finally {
      submittingDecisionRef.current = false;
      setSubmittingAction(null);
    }
  };

  const renderPendingDocMeta = (doc?: DocumentItem) => {
    if (doc) {
      return (
        <p
          className="mt-1 truncate text-[12.5px] font-medium text-[var(--ink-muted-hero)]"
          title={doc.originalFilename}
        >
          {doc.originalFilename}{" "}
          <span className="whitespace-nowrap text-[var(--ink-subtle)]">
            · {formatFileSize(doc.sizeBytes)} ·{" "}
            {doc.allowDownload ? "Cho phép tải" : "Không tải"}
          </span>
        </p>
      );
    }
    if (isDocumentsLoading) {
      return (
        <p className="mt-0.5 text-[12px] text-[var(--ink-subtle)]">
          Đang tải thông tin tệp...
        </p>
      );
    }
    return (
      <p className="mt-0.5 text-[12px] text-[var(--status-error-fg)]">Chưa có thông tin tệp</p>
    );
  };

  const activeReviewRequest =
    reviewTarget?.type === "REQUEST"
      ? requests.find((r) => r.id === reviewTarget.request.id) ??
        reviewTarget.request
      : null;

  const activeReviewDocumentId =
    reviewTarget?.type === "REQUEST"
      ? reviewTarget.request.documentId
      : reviewTarget?.type === "DOCUMENT"
        ? reviewTarget.documentId
        : null;

  const activeReviewDocument = activeReviewDocumentId
    ? documentMap.get(activeReviewDocumentId) ?? null
    : null;

  const isChangeRequestReview = Boolean(
    reviewTarget?.type === "REQUEST" &&
      activeReviewRequest &&
      (activeReviewRequest.requestType === "UPDATE" ||
        activeReviewRequest.requestType === "DELETE")
  );

  return (
    <>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-[22px] font-bold tracking-[-0.015em] text-[var(--ink-950)] sm:text-2xl">
              Kho tài liệu đào tạo
            </h2>
            <p className="mt-1 text-[13px] text-[var(--ink-muted-hero)]">
              Quản lý tài liệu và xét duyệt các yêu cầu từ Tư vấn viên.
            </p>
          </div>
          <button
            type="button"
            disabled={isRefreshing || isDocumentsLoading || isRequestsLoading}
            onClick={() => void handleRefresh()}
            className={`self-start sm:self-auto ${DOC_BTN_HEADER_SECONDARY}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
            <span>Làm mới</span>
          </button>
        </div>

        {bannerMessage && (
          <div
            role={bannerMessage.type === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border px-4 py-2.5 text-[13px] ${
              bannerMessage.type === "success"
                ? "border-[var(--status-active-fg)]/30 bg-[var(--status-active-bg)] text-[var(--status-active-fg)]"
                : bannerMessage.type === "info"
                  ? "border-[var(--citation-amber-border)] bg-[var(--citation-amber-bg)] text-[var(--citation-amber-text)]"
                  : "border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] text-[var(--status-error-fg)]"
            }`}
          >
            <div className="flex items-center gap-2">
              {bannerMessage.loading ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              ) : bannerMessage.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span className="font-medium">{bannerMessage.text}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              {bannerMessage.retryConflict && (
                <button
                  type="button"
                  onClick={() => void reloadAfterConflict()}
                  className="font-semibold underline hover:brightness-90 cursor-pointer"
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
                className="rounded-md p-1 text-current/70 hover:text-current cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-[var(--border-card-flat)]">
          <button
            type="button"
            onClick={() => setActiveTab("REPOSITORY")}
            className={`relative px-4 py-2.5 text-[13.5px] font-semibold transition-colors duration-[120ms] cursor-pointer ${
              activeTab === "REPOSITORY"
                ? "text-[var(--cobalt-start)]"
                : "text-[var(--ink-muted-hero)] hover:text-[var(--ink-950)]"
            }`}
          >
            <span>
              Kho tài liệu (<span className="tabular-nums">{documents.length}</span>)
            </span>
            {activeTab === "REPOSITORY" && (
              <motion.span
                layoutId="admin-docs-tab-indicator"
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.16,
                  ease: [0.22, 1, 0.36, 1],
                }}
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--cobalt-start)]"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("PENDING_REQUESTS")}
            className={`relative inline-flex items-center gap-1.5 px-4 py-2.5 text-[13.5px] font-semibold transition-colors duration-[120ms] cursor-pointer ${
              activeTab === "PENDING_REQUESTS"
                ? "text-[var(--cobalt-start)]"
                : "text-[var(--ink-muted-hero)] hover:text-[var(--ink-950)]"
            }`}
          >
            <span>Yêu cầu chờ duyệt</span>
            <span
              className={`inline-flex h-5 min-w-5 items-center justify-center rounded-[var(--radius-xs)] px-1.5 text-[11px] font-semibold tabular-nums ${
                requests.length > 0
                  ? "bg-[var(--cobalt-start)] text-white"
                  : "bg-[var(--surface-subtle)] text-[var(--ink-subtle)]"
              }`}
            >
              {requests.length}
            </span>
            {activeTab === "PENDING_REQUESTS" && (
              <motion.span
                layoutId="admin-docs-tab-indicator"
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.16,
                  ease: [0.22, 1, 0.36, 1],
                }}
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--cobalt-start)]"
              />
            )}
          </button>
        </div>

        {activeTab === "REPOSITORY" ? (
          <>
            {/* Thanh vòng đời 5 trạng thái & Tìm kiếm */}
            <div className="space-y-3">
              <DocumentPipelineBar
                documents={workspace.scopedDocuments}
                activeFilter={stageFilter}
                onSelectFilter={setStageFilter}
                layoutIdPrefix="admin-docs"
              />
              <DocumentOrganizationControls
                stageFilter={stageFilter}
                onResetStageFilter={() => setStageFilter("ALL")}
              />
            </div>

            {isDocumentsLoading ? (
              <div className={DOC_EMPTY_STATE_CARD}>
                <div className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--cobalt-start)]" />
                  <span>Đang tải kho tài liệu...</span>
                </div>
              </div>
            ) : documentsError ? (
              <div className={DOC_ERROR_STATE_CARD}>
                <p>{documentsError}</p>
                <button
                  type="button"
                  onClick={() => void fetchDocuments()}
                  className="mt-2 font-semibold text-[var(--cobalt-start)] hover:underline cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            ) : filteredDocuments.length === 0 ? (
              <div className={DOC_EMPTY_STATE_CARD}>
                {workspace.activeFolder ? (
                  <>
                    <p>Không tìm thấy tài liệu phù hợp trong “{workspace.activeFolder.name}”.</p>
                    <button type="button" className="mt-2 font-medium text-[var(--cobalt-start)] underline cursor-pointer" onClick={() => workspace.resetAllFilters()}>
                      Xem tất cả tài liệu
                    </button>
                  </>
                ) : documents.length === 0
                  ? "Kho tài liệu hiện đang trống."
                  : (
                    <>
                      <p>Không tìm thấy tài liệu phù hợp với bộ lọc hiện tại.</p>
                      <button
                        type="button"
                        className="mt-2 font-medium text-[var(--cobalt-start)] underline cursor-pointer"
                        onClick={() => {
                          workspace.resetAllFilters();
                          setStageFilter("ALL");
                        }}
                      >
                        Xóa bộ lọc
                      </button>
                    </>
                  )}
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="space-y-3 @4xl:hidden">
                  {filteredDocuments.map((doc) => {
                    const retryButton = renderRetryRag(doc, true);
                    const showFilename = !isTitleDuplicateOfFilename(
                      doc.title,
                      doc.originalFilename
                    );
                    return (
                      <div
                        key={doc.documentId}
                        className={DOC_MOBILE_CARD}
                      >
                        <div>
                          <div className="flex items-start gap-2">
                            <DocumentSelection doc={doc} />
                            <div className="mt-0.5 shrink-0">
                              <DocumentFormatBadge
                                filename={doc.originalFilename}
                                mimeType={doc.mimeType}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenDocumentView(doc)}
                              className="min-w-0 flex-1 text-left text-[14px] font-semibold text-[var(--ink-950)] hover:text-[var(--cobalt-start)] hover:underline [overflow-wrap:anywhere] cursor-pointer"
                            >
                              {doc.title}
                            </button>
                          </div>
                          {showFilename && (
                            <p className="mt-1 truncate pl-6 text-[12px] font-medium text-[var(--ink-muted-hero)]" title={doc.originalFilename}>
                              {doc.originalFilename}
                            </p>
                          )}
                          {doc.description && (
                            <p className="mt-0.5 line-clamp-1 pl-6 text-[12.5px] text-[var(--ink-muted-hero)]">
                              {doc.description}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 pl-6 text-[12px] text-[var(--ink-subtle)]">
                            <span className="tabular-nums">{formatFileSize(doc.sizeBytes)}</span>
                            <span>·</span>
                            <span>{doc.uploadedByName || "—"}</span>
                            {!doc.allowDownload && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5 font-medium text-[#475569]">
                                  <Lock className="h-3 w-3" aria-hidden="true" />
                                  Không cho tải
                                </span>
                              </>
                            )}
                          </div>
                          <div className="pl-6">
                            <DocumentFolderBadges docId={doc.documentId} maxVisible={2} />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <DocumentUnifiedStatusBadge
                            lifecycleStatus={doc.lifecycleStatus}
                            ragStatus={doc.ragStatus}
                          />
                        </div>

                        <div className="space-y-2.5 border-t border-[var(--border-row)] pt-2.5">
                          <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--ink-subtle)]">
                            <span>Ngày tạo:</span>
                            <span className="tabular-nums">{formatDateVi(doc.createdAt)}</span>
                          </div>
                          <div className={`grid gap-2 ${retryButton ? "grid-cols-3" : "grid-cols-2"}`}>
                            {retryButton}
                            <DocumentFolderAssignButton doc={doc} fullWidth />
                            <button
                              type="button"
                              onClick={() => handleOpenDocumentView(doc)}
                              className={`${DOC_BTN_ROW_NEUTRAL} ${DOC_BTN_MOBILE_MODIFIER}`}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Xem</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className={`hidden ${DOC_CARD_SURFACE} @4xl:block`}>
                  <div className="doc-thin-scrollbar overflow-x-auto">
                    <table className="w-full table-fixed text-left text-[13px]">
                      <thead className={DOC_TABLE_HEAD}>
                        <tr>
                          <th className={DOC_TABLE_HEAD_CELL}>
                            <div className="flex items-center gap-2.5">
                              <DocumentSelectAllCheckbox visibleIds={visibleDocumentIds} />
                              <span>Tài liệu</span>
                            </div>
                          </th>
                          <th className={`w-[144px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Trạng thái
                          </th>
                          <th className={`w-[132px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Người tải
                          </th>
                          <th className={`w-[92px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Ngày tạo
                          </th>
                          <th className={`w-[196px] ${DOC_TABLE_HEAD_CELL} text-right whitespace-nowrap`}>
                            Thao tác
                          </th>
                        </tr>
                      </thead>
                      <tbody className={DOC_TABLE_BODY}>
                        {filteredDocuments.map((doc) => {
                          const showFilename = !isTitleDuplicateOfFilename(
                            doc.title,
                            doc.originalFilename
                          );
                          const hasFolders = workspace.foldersByDocId.has(doc.documentId);
                          return (
                            <tr
                              key={doc.documentId}
                              className={DOC_TABLE_ROW}
                            >
                              <td className={`${DOC_TABLE_CELL} min-w-0 align-middle`}>
                                <div className="flex items-center gap-2 min-w-0">
                                  <DocumentSelection doc={doc} />
                                  <DocumentFormatBadge
                                    filename={doc.originalFilename}
                                    mimeType={doc.mimeType}
                                  />
                                  <button
                                    type="button"
                                    title={doc.title}
                                    onClick={() => handleOpenDocumentView(doc)}
                                    className="min-w-0 flex-1 truncate text-left text-[13.5px] font-semibold leading-snug text-[var(--ink-950)] hover:text-[var(--cobalt-start)] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-sm"
                                  >
                                    {doc.title}
                                  </button>
                                </div>
                                <div className="mt-1 flex min-w-0 items-center gap-1.5 pl-6 text-[12px] text-[var(--ink-subtle)]">
                                  <span className="shrink-0 whitespace-nowrap tabular-nums">
                                    {formatFileSize(doc.sizeBytes)}
                                  </span>
                                  {!doc.allowDownload && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11.5px] font-medium text-[#475569]">
                                        <Lock className="h-3 w-3" aria-hidden="true" />
                                        <span>Không cho tải</span>
                                      </span>
                                    </>
                                  )}
                                  {showFilename && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span
                                        title={doc.originalFilename}
                                        className="min-w-0 truncate"
                                      >
                                        {doc.originalFilename}
                                      </span>
                                    </>
                                  )}
                                  {hasFolders && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <DocumentFolderBadges
                                        docId={doc.documentId}
                                        maxVisible={1}
                                        inline
                                      />
                                    </>
                                  )}
                                </div>
                              </td>
                              <td className={`${DOC_TABLE_CELL} align-middle whitespace-nowrap`}>
                                <DocumentUnifiedStatusBadge
                                  lifecycleStatus={doc.lifecycleStatus}
                                  ragStatus={doc.ragStatus}
                                />
                              </td>
                              <td
                                title={doc.uploadedByEmail ?? undefined}
                                className={`${DOC_TABLE_CELL} align-middle text-[12px] text-[var(--ink-subtle)] truncate`}
                              >
                                {doc.uploadedByName || "—"}
                              </td>
                              <td className={`${DOC_TABLE_CELL} align-middle text-[12.5px] text-[var(--ink-muted-hero)] tabular-nums whitespace-nowrap`}>
                                {formatDateVi(doc.createdAt)}
                              </td>
                              <td className={`${DOC_TABLE_CELL} align-middle text-right whitespace-nowrap`}>
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {renderRetryRag(doc)}
                                  <DocumentFolderAssignButton doc={doc} compactIcon />
                                  <button
                                    type="button"
                                    onClick={() => handleOpenDocumentView(doc)}
                                    className={DOC_BTN_ROW_NEUTRAL}
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>Xem</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <DocumentBulkActionBar selectedIds={selectedDocumentIds} />
              </>
            )}
          </>
        ) : (
          /* Tab 2: Yêu cầu chờ xét duyệt */
          <>
            {documentsError && !isDocumentsLoading && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] px-4 py-2.5 text-[13px] text-[var(--status-error-fg)]"
              >
                <span>
                  Không thể tải thông tin chi tiết tài liệu ({documentsError}).
                </span>
                <button
                  type="button"
                  onClick={() => void fetchDocuments()}
                  className="font-semibold text-[var(--cobalt-start)] hover:underline cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            )}

            {isRequestsLoading ? (
              <div className={DOC_EMPTY_STATE_CARD}>
                <div className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--cobalt-start)]" />
                  <span>Đang tải danh sách yêu cầu chờ duyệt...</span>
                </div>
              </div>
            ) : requestsError ? (
              <div className={DOC_ERROR_STATE_CARD}>
                <p>{requestsError}</p>
                <button
                  type="button"
                  onClick={() => void fetchPendingRequests()}
                  className="mt-2 font-semibold text-[var(--cobalt-start)] hover:underline cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            ) : requests.length === 0 ? (
              <div className={DOC_EMPTY_STATE_CARD}>
                Không có yêu cầu nào đang chờ xét duyệt.
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="space-y-3 @4xl:hidden">
                  {requests.map((req) => {
                    const doc = documentMap.get(req.documentId);
                    return (
                      <div
                        key={req.id}
                        className={DOC_MOBILE_CARD}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold text-[var(--ink-950)] [overflow-wrap:anywhere]">
                              {req.documentTitle}
                            </p>
                            {renderPendingDocMeta(doc)}
                          </div>
                          <DocumentRequestTypeBadge type={req.requestType} />
                        </div>

                        <div className="flex flex-wrap justify-between gap-2 text-[12px] text-[var(--ink-subtle)]">
                          <span>Người gửi: {req.requestedByName}</span>
                          <span className="tabular-nums">{formatDateVi(req.createdAt)}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenRequestReview(req)}
                          className={`${DOC_BTN_ROW_PRIMARY} ${DOC_BTN_MOBILE_MODIFIER}`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Xem xét</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className={`hidden ${DOC_CARD_SURFACE} @4xl:block`}>
                  <div className="doc-thin-scrollbar overflow-x-auto">
                    <table className="w-full table-fixed text-left text-[13px]">
                      <thead className={DOC_TABLE_HEAD}>
                        <tr>
                          <th className={`w-[132px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Loại yêu cầu
                          </th>
                          <th className={DOC_TABLE_HEAD_CELL}>Tài liệu</th>
                          <th className={`w-[140px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Người gửi
                          </th>
                          <th className={`w-[116px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Ngày gửi
                          </th>
                          <th className={`w-[126px] ${DOC_TABLE_HEAD_CELL} text-right whitespace-nowrap`}>
                            Xét duyệt
                          </th>
                        </tr>
                      </thead>
                      <tbody className={DOC_TABLE_BODY}>
                        {requests.map((req) => {
                          const doc = documentMap.get(req.documentId);
                          return (
                            <tr
                              key={req.id}
                              className={DOC_TABLE_ROW}
                            >
                              <td className={`${DOC_TABLE_CELL} align-top whitespace-nowrap`}>
                                <DocumentRequestTypeBadge
                                  type={req.requestType}
                                />
                              </td>
                              <td className={`${DOC_TABLE_CELL} min-w-0 align-top`}>
                                <p className="text-[14px] font-semibold leading-snug text-[var(--ink-950)] [overflow-wrap:anywhere]">
                                  {req.documentTitle}
                                </p>
                                {renderPendingDocMeta(doc)}
                              </td>
                              <td className={`${DOC_TABLE_CELL} align-top text-[12px] text-[var(--ink-subtle)] truncate`}>
                                {req.requestedByName}
                              </td>
                              <td className={`${DOC_TABLE_CELL} align-top text-[12.5px] text-[var(--ink-muted-hero)] tabular-nums whitespace-nowrap`}>
                                {formatDateVi(req.createdAt)}
                              </td>
                              <td className={`${DOC_TABLE_CELL} align-top text-right whitespace-nowrap`}>
                                <button
                                  type="button"
                                  onClick={() => handleOpenRequestReview(req)}
                                  className={DOC_BTN_ROW_PRIMARY}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Xem xét</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Modal Xem trước & Xét duyệt tài liệu ADD / Xem chi tiết */}
      <DocumentReviewModal
        open={reviewTarget !== null && !isChangeRequestReview}
        request={activeReviewRequest}
        document={activeReviewDocument}
        isDocumentLoading={isDocumentsLoading}
        documentLoadError={documentsError}
        onRetryLoadDocument={() => void fetchDocuments()}
        onClose={() => {
          setReviewTarget(null);
          setDecisionError(null);
        }}
        onApprove={handleApproveRequest}
        onReject={handleRejectRequest}
        onReviewConflict={handleReviewConflict}
        submittingAction={submittingAction}
        decisionError={decisionError}
        onClearDecisionError={() => setDecisionError(null)}
      />

      {/* Modal Đối chiếu & Xét duyệt yêu cầu UPDATE / DELETE */}
      <DocumentChangeReviewModal
        open={isChangeRequestReview}
        request={activeReviewRequest}
        document={activeReviewDocument}
        isDocumentLoading={isDocumentsLoading}
        documentLoadError={documentsError}
        onRetryLoadDocument={() => void fetchDocuments()}
        onClose={() => {
          setReviewTarget(null);
          setDecisionError(null);
        }}
        onApprove={handleApproveRequest}
        onReject={handleRejectRequest}
        onOpenDocumentPreview={
          activeReviewDocument && activeReviewDocument.lifecycleStatus !== "ARCHIVED"
            ? () => handleOpenDocumentView(activeReviewDocument)
            : undefined
        }
        submittingAction={submittingAction}
        decisionError={decisionError}
        onClearDecisionError={() => setDecisionError(null)}
      />
    </>
  );
}
