import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { apiClient } from "@/lib/api/api-client";
import { ApiClientError } from "@/lib/api/api-error";
import type { DocumentItem, DocumentRagRequestResponse } from "@/types/document";
import {
  FOLDERS_API,
  buildFolderTree,
  getFolderPath,
  mapFolderApiError,
  matchesDocumentOwner,
  matchesSmartView,
  normalizeDocumentSearch,
  type AdvisorRequestsStatus,
  type DocumentFolder,
  type DocumentFolderNode,
  type DocumentSmartView,
  type FolderChange,
  type FolderChangeResult,
} from "@/components/documents/documentOrganization";

export type DocumentWorkspaceRole = "ADMIN" | "ADVISOR" | null;
export type DocumentWorkspaceSection = "DOCUMENTS" | "REQUESTS";

export interface DocumentViewSnapshot {
  documents: DocumentItem[];
  advisorRequests?: DocumentRagRequestResponse[];
  advisorRequestsStatus?: AdvisorRequestsStatus;
  currentUserId?: string | number | null;
  currentUserEmail?: string | null;
  activeSection?: DocumentWorkspaceSection;
  onEnsureDocumentsTab?: () => void;
}

export interface DocumentWorkspaceCounts {
  all: number;
  myUploads: number;
  needsAttention: number | null;
  unfiled: number;
  ragFailed: number;
  byFolder: Map<string, number>;
}

interface DocumentWorkspaceContextValue {
  enabled: boolean;
  role: DocumentWorkspaceRole;
  folders: DocumentFolder[];
  folderRoots: DocumentFolderNode[];
  folderById: Map<string, DocumentFolder>;
  folderNodeById: Map<string, DocumentFolderNode>;
  foldersByDocId: Map<string, DocumentFolder[]>;
  activeFolder: DocumentFolder | null;
  activeFolderPath: DocumentFolder[];
  smartView: DocumentSmartView;
  folderId: string;
  query: string;
  selected: Set<string>;
  isSelectionMode: boolean;
  loading: boolean;
  saving: boolean;
  error: string;
  notice: string;
  advisorRequestsStatus: AdvisorRequestsStatus;
  activeSection: DocumentWorkspaceSection;
  scopedDocuments: DocumentItem[];
  counts: DocumentWorkspaceCounts;
  setQuery: (value: string) => void;
  selectAllDocuments: () => void;
  selectSmartView: (view: DocumentSmartView) => void;
  selectFolderScope: (id: string) => void;
  resetAllFilters: () => void;
  enterSelectionMode: () => void;
  exitSelectionMode: () => void;
  toggleSelection: (docId: string) => void;
  toggleSelectAll: (visibleIds: string[]) => void;
  pruneSelection: (visibleIds: string[]) => void;
  clearSelection: () => void;
  changeFolder: (change: FolderChange) => Promise<boolean>;
  reloadFolders: () => void;
  clearNotice: () => void;
  syncViewSnapshot: (snapshot: DocumentViewSnapshot) => void;
}

const DocumentWorkspaceContext = createContext<DocumentWorkspaceContextValue | undefined>(undefined);

export function DocumentWorkspaceProvider({
  enabled,
  accountId,
  role,
  children,
}: {
  enabled: boolean;
  accountId?: string | number;
  role: DocumentWorkspaceRole;
  children: ReactNode;
}) {
  const [folders, setFolders] = useState<DocumentFolder[]>([]);
  const [smartView, setSmartView] = useState<DocumentSmartView>("ALL");
  const [folderId, setFolderId] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [fetchedKey, setFetchedKey] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [snapshot, setSnapshot] = useState<DocumentViewSnapshot>({ documents: [] });
  const ensureDocumentsTabRef = useRef<(() => void) | undefined>(undefined);

  // 1. Tải dữ liệu cây thư mục dùng chung từ backend khi đăng nhập hoặc làm mới
  const activeFetchKey =
    enabled && accountId ? `${String(accountId)}:${loadAttempt}` : "";

  useEffect(() => {
    if (!activeFetchKey) return;

    const controller = new AbortController();
    apiClient
      .get<DocumentFolder[]>(FOLDERS_API, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setFolders(Array.isArray(data) ? data : []);
          setError("");
          setFetchedKey(activeFetchKey);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("Không thể tải thư mục chung.");
          setFetchedKey(activeFetchKey);
        }
      });

    return () => controller.abort();
  }, [activeFetchKey]);

  const effectiveFolders = useMemo(
    () => (activeFetchKey ? folders : []),
    [activeFetchKey, folders]
  );
  const loading = Boolean(activeFetchKey) && fetchedKey !== activeFetchKey;
  const effectiveError = activeFetchKey ? error : "";

  // 2. Dựng cây 5 cấp, tính bộ đếm lối tắt và lọc danh sách tài liệu đang xem
  const {
    roots: folderRoots,
    byId: folderById,
    nodeById: folderNodeById,
    foldersByDocId,
  } = useMemo(() => buildFolderTree(effectiveFolders), [effectiveFolders]);

  const activeFolder = useMemo(
    () => (folderId ? folderById.get(folderId) ?? null : null),
    [folderById, folderId]
  );
  const effectiveFolderId = activeFolder ? folderId : "";

  const activeFolderPath = useMemo(
    () => getFolderPath(effectiveFolderId, folderById),
    [effectiveFolderId, folderById]
  );

  const advisorRequests = useMemo(
    () => snapshot.advisorRequests ?? [],
    [snapshot.advisorRequests]
  );
  const advisorRequestsStatus: AdvisorRequestsStatus =
    snapshot.advisorRequestsStatus ?? "idle";

  const searchableIndex = useMemo(
    () =>
      snapshot.documents.map((doc) => ({
        doc,
        title: normalizeDocumentSearch(doc.title),
        filename: normalizeDocumentSearch(doc.originalFilename),
      })),
    [snapshot.documents]
  );

  const activeFolderDocIds = useMemo(
    () => (activeFolder ? new Set(activeFolder.documentIds) : null),
    [activeFolder]
  );

  const scopedDocuments = useMemo(() => {
    const normalized = normalizeDocumentSearch(query);
    const words = normalized ? normalized.split(" ") : [];

    return searchableIndex
      .filter(({ doc, title, filename }) => {
        if (activeFolderDocIds && !activeFolderDocIds.has(doc.documentId)) {
          return false;
        }
        if (
          !matchesSmartView(doc, smartView, {
            currentUserId: snapshot.currentUserId,
            currentUserEmail: snapshot.currentUserEmail,
            advisorRequests,
            advisorRequestsStatus,
            foldersByDocId,
          })
        ) {
          return false;
        }
        if (
          words.length > 0 &&
          !words.every((word) => title.includes(word) || filename.includes(word))
        ) {
          return false;
        }
        return true;
      })
      .map(({ doc }) => doc);
  }, [
    searchableIndex,
    query,
    activeFolderDocIds,
    smartView,
    snapshot.currentUserId,
    snapshot.currentUserEmail,
    advisorRequests,
    advisorRequestsStatus,
    foldersByDocId,
  ]);

  const counts = useMemo<DocumentWorkspaceCounts>(() => {
    const visibleDocIds = new Set<string>();
    const isRequestsReady = advisorRequestsStatus === "ready";
    let myUploads = 0;
    let needsAttentionCount = 0;
    let ragFailed = 0;
    let unfiled = 0;

    for (const doc of snapshot.documents) {
      visibleDocIds.add(doc.documentId);
      if (!foldersByDocId.has(doc.documentId)) {
        unfiled += 1;
      }
      if (
        matchesDocumentOwner(doc, snapshot.currentUserId, snapshot.currentUserEmail)
      ) {
        myUploads += 1;
      }
      if (
        isRequestsReady &&
        matchesSmartView(doc, "NEEDS_ATTENTION", {
          currentUserId: snapshot.currentUserId,
          currentUserEmail: snapshot.currentUserEmail,
          advisorRequests,
          advisorRequestsStatus,
          foldersByDocId,
        })
      ) {
        needsAttentionCount += 1;
      }
      if (doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "FAILED") {
        ragFailed += 1;
      }
    }

    const byFolder = new Map<string, number>();
    for (const folder of effectiveFolders) {
      let count = 0;
      for (const id of folder.documentIds) {
        if (visibleDocIds.has(id)) count += 1;
      }
      byFolder.set(folder.id, count);
    }

    return {
      all: snapshot.documents.length,
      myUploads,
      needsAttention: isRequestsReady ? needsAttentionCount : null,
      unfiled,
      ragFailed,
      byFolder,
    };
  }, [
    snapshot.documents,
    snapshot.currentUserId,
    snapshot.currentUserEmail,
    advisorRequests,
    advisorRequestsStatus,
    effectiveFolders,
    foldersByDocId,
  ]);

  // 3. Chọn nhiều tài liệu để thao tác hàng loạt
  const clearSelection = useCallback(() => {
    setSelected(new Set());
    setIsSelectionMode(false);
  }, []);

  const enterSelectionMode = useCallback(() => {
    setIsSelectionMode(true);
  }, []);

  const exitSelectionMode = clearSelection;

  const pruneSelection = useCallback((visibleIds: string[]) => {
    const visibleSet = new Set(visibleIds);
    setSelected((previous) => {
      if (previous.size === 0) return previous;
      let changed = false;
      const next = new Set<string>();
      for (const id of previous) {
        if (visibleSet.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : previous;
    });
  }, []);

  const ensureDocumentsTab = useCallback(() => {
    ensureDocumentsTabRef.current?.();
  }, []);

  const selectAllDocuments = useCallback(() => {
    setSmartView("ALL");
    setFolderId("");
    clearSelection();
    ensureDocumentsTab();
  }, [clearSelection, ensureDocumentsTab]);

  const selectSmartView = useCallback(
    (view: DocumentSmartView) => {
      setSmartView(view);
      setFolderId("");
      clearSelection();
      ensureDocumentsTab();
    },
    [clearSelection, ensureDocumentsTab]
  );

  const selectFolderScope = useCallback(
    (id: string) => {
      setSmartView("ALL");
      setFolderId(id);
      clearSelection();
      ensureDocumentsTab();
    },
    [clearSelection, ensureDocumentsTab]
  );

  const resetAllFilters = useCallback(() => {
    setSmartView("ALL");
    setFolderId("");
    setQuery("");
    clearSelection();
  }, [clearSelection]);

  const toggleSelection = useCallback((docId: string) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(docId)) next.delete(docId);
      else next.add(docId);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback((visibleIds: string[]) => {
    setSelected((previous) => {
      if (visibleIds.length === 0) return previous;
      const allSelected = visibleIds.every((id) => previous.has(id));
      const next = new Set(previous);
      if (allSelected) {
        for (const id of visibleIds) next.delete(id);
      } else {
        for (const id of visibleIds) next.add(id);
      }
      return next;
    });
  }, []);

  // 4. Cập nhật cây thư mục dùng chung qua PATCH /document-folders và tự đồng bộ khi xung đột 404/409
  const changeFolder = useCallback(
    async (change: FolderChange): Promise<boolean> => {
      setSaving(true);
      setError("");
      setNotice("");
      try {
        const result = await apiClient.patch<FolderChangeResult>(FOLDERS_API, change);
        setFolders(result.folders);

        if (change.action === "ADD" || change.action === "REMOVE") {
          const ids = result.changedDocumentIds;
          const folderName = result.folders.find(
            (folder) => folder.id === change.folderId
          )?.name;
          clearSelection();
          setNotice(
            ids.length
              ? change.action === "ADD"
                ? `Đã thêm ${ids.length} tài liệu vào “${folderName}”.`
                : `Đã gỡ ${ids.length} tài liệu khỏi “${folderName}”.`
              : change.action === "ADD"
                ? "Tài liệu đã có trong thư mục này."
                : "Tài liệu đã được gỡ."
          );
        } else if (change.action === "CREATE") {
          setNotice(`Đã tạo thư mục “${change.name.trim()}”.`);
        } else if (change.action === "RENAME") {
          setNotice(`Đã đổi tên thư mục thành “${change.name.trim()}”.`);
        } else if (change.action === "DELETE") {
          const validIds = new Set(result.folders.map((folder) => folder.id));
          if (folderId && !validIds.has(folderId)) {
            setFolderId("");
          }
          setNotice("Đã xóa thư mục chung (tài liệu gốc vẫn được giữ nguyên).");
        }

        return true;
      } catch (err) {
        setError(mapFolderApiError(err));
        if (err instanceof ApiClientError && (err.status === 404 || err.status === 409)) {
          try {
            const latest = await apiClient.get<DocumentFolder[]>(FOLDERS_API);
            const nextFolders = Array.isArray(latest) ? latest : [];
            setFolders(nextFolders);
            if (folderId && !nextFolders.some((folder) => folder.id === folderId)) {
              setFolderId("");
            }
          } catch {
            // Keep the original conflict/not-found error message visible.
          }
        }
        return false;
      } finally {
        setSaving(false);
      }
    },
    [clearSelection, folderId]
  );

  const reloadFolders = useCallback(() => {
    setError("");
    setLoadAttempt((attempt) => attempt + 1);
  }, []);

  const clearNotice = useCallback(() => {
    setNotice("");
  }, []);

  const syncViewSnapshot = useCallback((next: DocumentViewSnapshot) => {
    ensureDocumentsTabRef.current = next.onEnsureDocumentsTab;
    setSnapshot((prev) => {
      if (
        prev.documents === next.documents &&
        prev.advisorRequests === next.advisorRequests &&
        prev.advisorRequestsStatus === next.advisorRequestsStatus &&
        prev.currentUserId === next.currentUserId &&
        prev.currentUserEmail === next.currentUserEmail &&
        prev.activeSection === next.activeSection
      ) {
        return prev;
      }
      return {
        documents: next.documents,
        advisorRequests: next.advisorRequests,
        advisorRequestsStatus: next.advisorRequestsStatus,
        currentUserId: next.currentUserId,
        currentUserEmail: next.currentUserEmail,
        activeSection: next.activeSection,
      };
    });
  }, []);

  const value: DocumentWorkspaceContextValue = {
    enabled,
    role,
    folders: effectiveFolders,
    folderRoots,
    folderById,
    folderNodeById,
    foldersByDocId,
    activeFolder,
    activeFolderPath,
    smartView,
    folderId: effectiveFolderId,
    query,
    selected,
    isSelectionMode,
    loading,
    saving,
    error: effectiveError,
    notice,
    advisorRequestsStatus,
    activeSection: snapshot.activeSection ?? "DOCUMENTS",
    scopedDocuments,
    counts,
    setQuery,
    selectAllDocuments,
    selectSmartView,
    selectFolderScope,
    resetAllFilters,
    enterSelectionMode,
    exitSelectionMode,
    toggleSelection,
    toggleSelectAll,
    pruneSelection,
    clearSelection,
    changeFolder,
    reloadFolders,
    clearNotice,
    syncViewSnapshot,
  };

  return (
    <DocumentWorkspaceContext.Provider value={value}>
      {children}
    </DocumentWorkspaceContext.Provider>
  );
}

export function useDocumentWorkspace() {
  const ctx = useContext(DocumentWorkspaceContext);
  if (!ctx) {
    throw new Error("useDocumentWorkspace phải được sử dụng bên trong DocumentWorkspaceProvider");
  }
  return ctx;
}
