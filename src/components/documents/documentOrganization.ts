import { ApiClientError } from "@/lib/api/api-error";
import type { DocumentItem, DocumentRagRequestResponse } from "@/types/document";

export const MAX_FOLDER_DEPTH = 5;
export const FOLDERS_API = "/document-folders";

export type DocumentFolder = {
  id: string;
  name: string;
  parentId?: string | null;
  documentIds: string[];
};

export type DocumentFolderNode = DocumentFolder & {
  depth: number;
  children: DocumentFolderNode[];
};

export type DocumentSmartView =
  | "ALL"
  | "MY_UPLOADS"
  | "NEEDS_ATTENTION"
  | "UNFILED"
  | "RAG_FAILED";

export type FolderChange =
  | { action: "CREATE"; folderId: string; parentId?: string | null; name: string }
  | { action: "RENAME"; folderId: string; name: string }
  | { action: "DELETE"; folderId: string }
  | { action: "ADD" | "REMOVE"; folderId: string; documentIds: string[] };

export type FolderChangeResult = {
  folders: DocumentFolder[];
  changedDocumentIds: string[];
};

export function normalizeDocumentSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d")
    .replace(/([a-z])(?=\d)/g, "$1 ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function buildFolderTree(folders: DocumentFolder[]): {
  roots: DocumentFolderNode[];
  byId: Map<string, DocumentFolder>;
  nodeById: Map<string, DocumentFolderNode>;
  foldersByDocId: Map<string, DocumentFolder[]>;
} {
  const byId = new Map<string, DocumentFolder>();
  const foldersByDocId = new Map<string, DocumentFolder[]>();

  for (const folder of folders) {
    byId.set(folder.id, folder);
    for (const docId of folder.documentIds) {
      const list = foldersByDocId.get(docId);
      if (list) list.push(folder);
      else foldersByDocId.set(docId, [folder]);
    }
  }

  const childrenByParentId = new Map<string | null, DocumentFolder[]>();
  for (const folder of folders) {
    const parentId = folder.parentId && byId.has(folder.parentId) ? folder.parentId : null;
    const list = childrenByParentId.get(parentId);
    if (list) list.push(folder);
    else childrenByParentId.set(parentId, [folder]);
  }

  const nodeById = new Map<string, DocumentFolderNode>();
  const visited = new Set<string>();

  function buildNodes(parentId: string | null, depth: number): DocumentFolderNode[] {
    if (depth > MAX_FOLDER_DEPTH) return [];
    const siblings = childrenByParentId.get(parentId) ?? [];
    const nodes: DocumentFolderNode[] = [];
    for (const folder of siblings) {
      if (visited.has(folder.id)) continue;
      visited.add(folder.id);
      const node: DocumentFolderNode = {
        ...folder,
        depth,
        children: buildNodes(folder.id, depth + 1),
      };
      nodeById.set(node.id, node);
      nodes.push(node);
    }
    return nodes;
  }

  const roots = buildNodes(null, 1);
  return { roots, byId, nodeById, foldersByDocId };
}

export function getFolderPath(
  folderId: string | null | undefined,
  byId: Map<string, DocumentFolder>
): DocumentFolder[] {
  const path: DocumentFolder[] = [];
  const visited = new Set<string>();
  let cursor = folderId ?? null;

  while (cursor && !visited.has(cursor)) {
    const folder = byId.get(cursor);
    if (!folder) break;
    visited.add(cursor);
    path.unshift(folder);
    cursor = folder.parentId ?? null;
  }
  return path;
}

export function countDescendants(node: DocumentFolderNode | undefined): number {
  if (!node) return 0;
  let total = 0;
  for (const child of node.children) {
    total += 1 + countDescendants(child);
  }
  return total;
}

export function flattenFolderTree(
  roots: DocumentFolderNode[]
): Array<{ folder: DocumentFolder; depth: number; pathText: string }> {
  const flat: Array<{ folder: DocumentFolder; depth: number; pathText: string }> = [];
  function visit(nodes: DocumentFolderNode[], trail: string[]) {
    for (const node of nodes) {
      const nextTrail = [...trail, node.name];
      flat.push({
        folder: node,
        depth: node.depth,
        pathText: nextTrail.join(" / "),
      });
      visit(node.children, nextTrail);
    }
  }
  visit(roots, []);
  return flat;
}

export function matchesDocumentOwner(
  doc: DocumentItem,
  userId?: string | number | null,
  userEmail?: string | null
): boolean {
  const normalizedUserId =
    userId !== undefined && userId !== null ? String(userId).trim().toLowerCase() : "";
  const uploaderId = doc.uploadedById?.trim().toLowerCase() ?? "";

  if (normalizedUserId && uploaderId) return normalizedUserId === uploaderId;
  if (uploaderId && !normalizedUserId) return false;

  const normalizedUserEmail = userEmail?.trim().toLowerCase() ?? "";
  const uploaderEmail = doc.uploadedByEmail?.trim().toLowerCase() ?? "";
  return Boolean(normalizedUserEmail && uploaderEmail && normalizedUserEmail === uploaderEmail);
}

export interface SmartViewMatchContext {
  currentUserId?: string | number | null;
  currentUserEmail?: string | null;
  latestRequestByDocId?: Map<string, DocumentRagRequestResponse>;
  foldersByDocId?: Map<string, DocumentFolder[]>;
}

export function matchesSmartView(
  doc: DocumentItem,
  smartView: DocumentSmartView,
  context: SmartViewMatchContext
): boolean {
  switch (smartView) {
    case "ALL":
      return true;
    case "MY_UPLOADS":
      return matchesDocumentOwner(doc, context.currentUserId, context.currentUserEmail);
    case "UNFILED":
      return !context.foldersByDocId?.has(doc.documentId);
    case "RAG_FAILED":
      return doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "FAILED";
    case "NEEDS_ATTENTION": {
      if (doc.lifecycleStatus === "DRAFT" && (doc.ragStatus === "NOT_INDEXED" || doc.ragStatus === "FAILED")) {
        return true;
      }
      const latestReq = context.latestRequestByDocId?.get(doc.documentId);
      return latestReq?.status === "REJECTED";
    }
  }
}

export function mapFolderApiError(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.status === 409) {
      return "Tên thư mục đã tồn tại ở cấp này. Cây thư mục đã được đồng bộ lại.";
    }
    if (err.status === 400) {
      return `Thư mục chỉ hỗ trợ tối đa ${MAX_FOLDER_DEPTH} cấp và tên dài từ 1–100 ký tự.`;
    }
    if (err.status === 404) {
      return "Thư mục hoặc tài liệu không còn tồn tại (có thể vừa được người khác thay đổi). Cây thư mục đã được đồng bộ lại.";
    }
  }
  return "Không thể lưu thay đổi. Vui lòng thử lại.";
}
