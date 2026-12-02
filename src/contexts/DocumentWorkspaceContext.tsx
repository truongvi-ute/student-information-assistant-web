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
import { generateClientMessageId } from "@/utils/client-message-id";
import {
  FOLDERS_API,
  buildFolderTree,
  getFolderPath,
  mapFolderApiError,
  matchesDocumentOwner,
  matchesSmartView,
  normalizeDocumentSearch,
  type DocumentFolder,
  type DocumentFolderNode,
  type DocumentSmartView,
  type FolderChange,
  type FolderChangeResult,
} from "@/components/documents/documentOrganization";

export type DocumentWorkspaceRole = "ADMIN" | "ADVISOR" | null;

export interface DocumentViewSnapshot {
  documents: DocumentItem[];
  advisorRequests?: DocumentRagRequestResponse[];
  currentUserId?: string | number | null;
  currentUserEmail?: string | null;
  onEnsureDocumentsTab?: () => void;
}

export interface DocumentWorkspaceCounts {
  all: number;
  myUploads: number;
  needsAttention: number;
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
  loading: boolean;
  saving: boolean;
  error: string;
  notice: string;
  scopedDocuments: DocumentItem[];
  counts: DocumentWorkspaceCounts;
  setQuery: (value: string) => void;
  selectAllDocuments: () => void;
  selectSmartView: (view: DocumentSmartView) => void;
  selectFolderScope: (id: string) => void;
  resetAllFilters: () => void;
  toggleSelection: (docId: string) => void;
  toggleSelectAll: (visibleIds: string[]) => void;
  clearSelection: () => void;
  changeFolder: (change: FolderChange) => Promise<boolean>;
  createFolderAndAssign: (
    name: string,
    parentId: string | null,
    documentIds: string[]
  ) => Promise<boolean>;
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

  const latestRequestByDocId = useMemo(() => {
    const map = new Map<string, DocumentRagRequestResponse>();
    const list = snapshot.advisorRequests;
    if (!list?.length) return map;

    for (const req of list) {
      const existing = map.get(req.documentId);
      if (!existing || Date.parse(req.createdAt) >= Date.parse(existing.createdAt)) {
        map.set(req.documentId, req);
      }
    }
    return map;
  }, [snapshot.advisorRequests]);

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
            latestRequestByDocId,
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
    latestRequestByDocId,
    foldersByDocId,
  ]);

  const counts = useMemo<DocumentWorkspaceCounts>(() => {
    const visibleDocIds = new Set<string>();
    let myUploads = 0;
    let needsAttention = 0;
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
        matchesSmartView(doc, "NEEDS_ATTENTION", {
          currentUserId: snapshot.currentUserId,
          currentUserEmail: snapshot.currentUserEmail,
          latestRequestByDocId,
          foldersByDocId,
        })
      ) {
        needsAttention += 1;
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
      needsAttention,
      unfiled,
      ragFailed,
      byFolder,
    };
  }, [
    snapshot.documents,
    snapshot.currentUserId,
    snapshot.currentUserEmail,
    latestRequestByDocId,
    effectiveFolders,
    foldersByDocId,
  ]);

  // 3. Chọn nhiều tài liệu để thao tác hàng loạt
  const clearSelection = useCallback(() => {
    setSelected(new Set());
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

  const createFolderAndAssign = useCallback(
    async (
      name: string,
      parentId: string | null,
      documentIds: string[]
    ): Promise<boolean> => {
      const cleanName = name.trim();
      if (!cleanName) return false;
      const newFolderId = generateClientMessageId();
      const created = await changeFolder({
        action: "CREATE",
        folderId: newFolderId,
        parentId,
        name: cleanName,
      });
      if (!created) return false;

      if (documentIds.length > 0) {
        return changeFolder({
          action: "ADD",
          folderId: newFolderId,
          documentIds,
        });
      }
      return true;
    },
    [changeFolder]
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
        prev.currentUserId === next.currentUserId &&
        prev.currentUserEmail === next.currentUserEmail
      ) {
        return prev;
      }
      return {
        documents: next.documents,
        advisorRequests: next.advisorRequests,
        currentUserId: next.currentUserId,
        currentUserEmail: next.currentUserEmail,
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
    loading,
    saving,
    error: effectiveError,
    notice,
    scopedDocuments,
    counts,
    setQuery,
    selectAllDocuments,
    selectSmartView,
    selectFolderScope,
    resetAllFilters,
    toggleSelection,
    toggleSelectAll,
    clearSelection,
    changeFolder,
    createFolderAndAssign,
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
