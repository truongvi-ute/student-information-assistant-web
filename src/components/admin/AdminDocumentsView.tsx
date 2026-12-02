import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/router";
import { motion, useReducedMotion } from "framer-motion";
import {
  Search,
  X,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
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
  DocumentLifecycleBadge,
  DocumentProcessingBadge,
  DocumentRequestTypeBadge,
  formatDateVi,
} from "@/components/documents/DocumentStatusBadges";
import { documentService } from "@/services/document.service";
import { ApiClientError } from "@/lib/api/api-error";
import type {
  DocumentItem,
  DocumentRagRequestResponse,
} from "@/types/document";
import { formatFileSize } from "@/validations/document.validation";
import {
  DOC_BTN_HEADER_SECONDARY,
  DOC_BTN_MOBILE_MODIFIER,
  DOC_BTN_ROW_NEUTRAL,
  DOC_BTN_ROW_PRIMARY,
  DOC_CARD_SURFACE,
  DOC_EMPTY_STATE_CARD,
  DOC_ERROR_STATE_CARD,
  DOC_MOBILE_CARD,
  DOC_SEARCH_INPUT,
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

  const setActiveTab = (tab: AdminDocTab) => {
    const query = { ...router.query };
    if (tab === "PENDING_REQUESTS") {
      query.tab = "requests";
    } else {
      query.tab = "repository";
    }
    void router.push({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
  };

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [requests, setRequests] = useState<DocumentRagRequestResponse[]>([]);
  const [isDocumentsLoading, setIsDocumentsLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [isRequestsLoading, setIsRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const retryingRef = useRef(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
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

  const fetchDocuments = useCallback(async (): Promise<boolean> => {
    try {
      setIsDocumentsLoading(true);
      setDocumentsError(null);
      const data = await documentService.getDocuments();
      setDocuments(data);
      return true;
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setDocumentsError(err.message);
      } else {
        setDocumentsError("Không thể tải kho tài liệu.");
      }
      return false;
    } finally {
      setIsDocumentsLoading(false);
    }
  }, []);

  const fetchPendingRequests = useCallback(async (): Promise<boolean> => {
    try {
      setIsRequestsLoading(true);
      setRequestsError(null);
      const data = await documentService.getPendingRequests();
      setRequests(data);
      return true;
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setRequestsError(err.message);
      } else {
        setRequestsError("Không thể tải danh sách yêu cầu chờ duyệt.");
      }
      return false;
    } finally {
      setIsRequestsLoading(false);
    }
  }, []);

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
    try {
      await Promise.all([fetchDocuments(), fetchPendingRequests()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchDocuments, fetchPendingRequests, isRefreshing]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    documentService
      .getDocuments()
      .then((data) => {
        if (isMounted) {
          setDocuments(data);
          setIsDocumentsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          if (err instanceof ApiClientError) {
            setDocumentsError(err.message);
          } else {
            setDocumentsError("Không thể tải kho tài liệu.");
          }
          setIsDocumentsLoading(false);
        }
      });

    documentService
      .getPendingRequests()
      .then((data) => {
        if (isMounted) {
          setRequests(data);
          setIsRequestsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          if (err instanceof ApiClientError) {
            setRequestsError(err.message);
          } else {
            setRequestsError("Không thể tải danh sách yêu cầu chờ duyệt.");
          }
          setIsRequestsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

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

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchSearch =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.originalFilename.toLowerCase().includes(q);
      return matchSearch && matchesDocumentStageFilter(doc, stageFilter);
    });
  }, [documents, searchQuery, stageFilter]);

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
              targetDoc.ragStatus === "NOT_INDEXED"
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
                documents={documents}
                activeFilter={stageFilter}
                onSelectFilter={setStageFilter}
                layoutIdPrefix="admin-docs"
              />
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-subtle)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm theo tên tài liệu hoặc tên tệp..."
                  className={DOC_SEARCH_INPUT}
                />
              </div>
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
                {documents.length === 0
                  ? "Kho tài liệu hiện đang trống."
                  : "Không tìm thấy tài liệu phù hợp."}
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="space-y-3 @4xl:hidden">
                  {filteredDocuments.map((doc) => {
                    const retryButton = renderRetryRag(doc, true);
                    return (
                      <div
                        key={doc.documentId}
                        className={DOC_MOBILE_CARD}
                      >
                        <div>
                          <p className="text-[14px] font-semibold text-[var(--ink-950)] [overflow-wrap:anywhere]">
                            {doc.title}
                          </p>
                          <p className="mt-1 text-[12.5px] font-medium text-[var(--ink-muted-hero)] [overflow-wrap:anywhere]">
                            {doc.originalFilename}{" "}
                            <span className="whitespace-nowrap text-[var(--ink-subtle)]">
                              · {formatFileSize(doc.sizeBytes)}
                            </span>
                          </p>
                          {doc.description && (
                            <p className="mt-1 line-clamp-2 text-[13px] text-[var(--ink-muted-hero)]">
                              {doc.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <DocumentLifecycleBadge status={doc.lifecycleStatus} />
                          <DocumentProcessingBadge
                            lifecycleStatus={doc.lifecycleStatus}
                            ragStatus={doc.ragStatus}
                          />
                          <span className="inline-flex rounded-[var(--radius-xs)] border border-[var(--border-card-flat)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--ink-subtle)]">
                            {doc.allowDownload
                              ? "Cho phép tải"
                              : "Không cho phép tải"}
                          </span>
                        </div>

                        <div className="space-y-2.5 border-t border-[var(--border-row)] pt-2.5">
                          <p className="text-[12px] text-[var(--ink-subtle)]">
                            Người tải: {doc.uploadedByName || "—"}
                          </p>
                          <div className={retryButton ? "grid grid-cols-2 gap-2" : ""}>
                            {retryButton}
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
                          <th className={DOC_TABLE_HEAD_CELL}>Tài liệu</th>
                          <th className={`w-[122px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Tải xuống
                          </th>
                          <th className={`w-[126px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Trạng thái tài liệu
                          </th>
                          <th className={`w-[152px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Trạng thái xử lý
                          </th>
                          <th className={`w-[122px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Người tải lên
                          </th>
                          <th className={`w-[178px] ${DOC_TABLE_HEAD_CELL} text-right whitespace-nowrap`}>
                            Chi tiết
                          </th>
                        </tr>
                      </thead>
                      <tbody className={DOC_TABLE_BODY}>
                        {filteredDocuments.map((doc) => (
                          <tr
                            key={doc.documentId}
                            className={DOC_TABLE_ROW}
                          >
                            <td className={`${DOC_TABLE_CELL} min-w-0 align-top`}>
                              <p className="text-[14px] font-semibold leading-snug text-[var(--ink-950)] [overflow-wrap:anywhere]">
                                {doc.title}
                              </p>
                              <p
                                className="mt-1 truncate text-[12.5px] font-medium text-[var(--ink-muted-hero)]"
                                title={doc.originalFilename}
                              >
                                {doc.originalFilename}{" "}
                                <span className="whitespace-nowrap font-normal text-[var(--ink-subtle)]">
                                  · {formatFileSize(doc.sizeBytes)}
                                </span>
                              </p>
                              {doc.description && (
                                <p className="mt-0.5 line-clamp-1 text-[13px] text-[var(--ink-muted-hero)]">
                                  {doc.description}
                                </p>
                              )}
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-top whitespace-nowrap`}>
                              <span
                                className={`inline-flex rounded-[var(--radius-xs)] border px-2 py-0.5 text-[12px] font-medium ${
                                  doc.allowDownload
                                    ? "border-[var(--border-card-flat)] bg-[var(--surface-subtle)] text-[var(--ink-950)]"
                                    : "border-[var(--border-card-flat)] bg-[var(--surface-subtle)] text-[var(--ink-subtle)]"
                                }`}
                              >
                                {doc.allowDownload
                                  ? "Cho phép"
                                  : "Không cho phép"}
                              </span>
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-top whitespace-nowrap`}>
                              <DocumentLifecycleBadge
                                status={doc.lifecycleStatus}
                              />
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-top whitespace-nowrap`}>
                              <DocumentProcessingBadge
                                lifecycleStatus={doc.lifecycleStatus}
                                ragStatus={doc.ragStatus}
                              />
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-top text-[12px] text-[var(--ink-subtle)] truncate`}>
                              {doc.uploadedByName || "—"}
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-top text-right whitespace-nowrap`}>
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {renderRetryRag(doc)}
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
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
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
