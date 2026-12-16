import { isPdfDocument } from "@/components/documents/DocumentStatusBadges";
import type { DocumentItem } from "@/types/document";

export type DocumentFormatFilter = "ALL" | "PDF" | "DOCX";
export type DocumentDownloadFilter = "ALL" | "ALLOWED" | "RESTRICTED";
export type DocumentSortOrder = "NEWEST" | "OLDEST" | "TITLE_ASC";

export interface DocumentExtraFilters {
  format: DocumentFormatFilter;
  download: DocumentDownloadFilter;
  uploader: string;
  sort: DocumentSortOrder;
}

export const DEFAULT_DOCUMENT_EXTRA_FILTERS: DocumentExtraFilters = {
  format: "ALL",
  download: "ALL",
  uploader: "",
  sort: "NEWEST",
};

export function countActiveExtraFilters(filters: DocumentExtraFilters): number {
  let count = 0;
  if (filters.format !== "ALL") count += 1;
  if (filters.download !== "ALL") count += 1;
  if (filters.uploader.trim()) count += 1;
  if (filters.sort !== "NEWEST") count += 1;
  return count;
}

export function getDocumentUploaderKey(doc: DocumentItem): string {
  const email = doc.uploadedByEmail?.trim().toLowerCase();
  if (email) return `email:${email}`;
  const id = doc.uploadedById?.trim().toLowerCase();
  if (id) return `id:${id}`;
  const name = doc.uploadedByName?.trim().toLowerCase();
  if (name) return `name:${name}`;
  return "";
}

export function listAvailableUploaders(
  documents: DocumentItem[]
): Array<{ key: string; label: string }> {
  const map = new Map<string, string>();
  for (const doc of documents) {
    const key = getDocumentUploaderKey(doc);
    if (!key) continue;
    if (!map.has(key)) {
      map.set(key, doc.uploadedByName?.trim() || doc.uploadedByEmail?.trim() || "Không rõ");
    }
  }
  return Array.from(map.entries())
    .map(([key, label]) => ({ key, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "vi"));
}

export function applyDocumentExtraFilters(
  documents: DocumentItem[],
  filters: DocumentExtraFilters
): DocumentItem[] {
  const filtered = documents.filter((doc) => {
    if (filters.format !== "ALL") {
      const pdf = isPdfDocument(doc.originalFilename, doc.mimeType);
      if (filters.format === "PDF" && !pdf) return false;
      if (filters.format === "DOCX" && pdf) return false;
    }
    if (filters.download === "ALLOWED" && !doc.allowDownload) return false;
    if (filters.download === "RESTRICTED" && doc.allowDownload) return false;
    if (filters.uploader && getDocumentUploaderKey(doc) !== filters.uploader) {
      return false;
    }
    return true;
  });

  if (filters.sort === "NEWEST" && filtered.length <= 1) return filtered;

  return [...filtered].sort((a, b) => {
    if (filters.sort === "TITLE_ASC") {
      return a.title.localeCompare(b.title, "vi");
    }
    const ta = Date.parse(a.createdAt);
    const tb = Date.parse(b.createdAt);
    const aMs = Number.isFinite(ta) ? ta : 0;
    const bMs = Number.isFinite(tb) ? tb : 0;
    return filters.sort === "OLDEST" ? aMs - bMs : bMs - aMs;
  });
}

export function findDuplicateDocumentTitles(documents: DocumentItem[]): Set<string> {
  const counts = new Map<string, number>();
  for (const doc of documents) {
    const key = doc.title.trim().toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const duplicates = new Set<string>();
  for (const [key, count] of counts) {
    if (count > 1) duplicates.add(key);
  }
  return duplicates;
}
