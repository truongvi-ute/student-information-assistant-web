import type { DocumentItem } from "@/types/document";

export type DocumentStageFilter =
  | "ALL"
  | "DRAFT_NOT_INDEXED"
  | "DRAFT_PROCESSING"
  | "DRAFT_FAILED"
  | "ACTIVE_READY"
  | "ARCHIVED_DISABLED";

export interface StageMeta {
  id: DocumentStageFilter;
  label: string;
  dotClass: string;
}

export const PIPELINE_STAGES: StageMeta[] = [
  { id: "ALL", label: "Tất cả", dotClass: "bg-[#64748B]" },
  { id: "DRAFT_NOT_INDEXED", label: "Bản nháp", dotClass: "bg-[#64748B]" },
  { id: "DRAFT_PROCESSING", label: "Đang xử lý", dotClass: "bg-[#0E4DA4]" },
  { id: "DRAFT_FAILED", label: "Lỗi xử lý", dotClass: "bg-[#DC2626]" },
  { id: "ACTIVE_READY", label: "Đang sử dụng", dotClass: "bg-[#16A34A]" },
  { id: "ARCHIVED_DISABLED", label: "Đã lưu trữ", dotClass: "bg-[#475569]" },
];

export const STAGE_FILTER_LABELS: Record<DocumentStageFilter, string> = {
  ALL: "Tất cả trạng thái",
  DRAFT_NOT_INDEXED: "Bản nháp",
  DRAFT_PROCESSING: "Đang xử lý",
  DRAFT_FAILED: "Lỗi xử lý",
  ACTIVE_READY: "Đang sử dụng",
  ARCHIVED_DISABLED: "Đã lưu trữ",
};

export function countDocumentsByStage(
  documents: DocumentItem[]
): Record<DocumentStageFilter, number> {
  const result: Record<DocumentStageFilter, number> = {
    ALL: documents.length,
    DRAFT_NOT_INDEXED: 0,
    DRAFT_PROCESSING: 0,
    DRAFT_FAILED: 0,
    ACTIVE_READY: 0,
    ARCHIVED_DISABLED: 0,
  };

  for (const doc of documents) {
    if (doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "NOT_INDEXED") {
      result.DRAFT_NOT_INDEXED += 1;
    } else if (
      doc.lifecycleStatus === "DRAFT" &&
      doc.ragStatus === "PROCESSING"
    ) {
      result.DRAFT_PROCESSING += 1;
    } else if (doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "FAILED") {
      result.DRAFT_FAILED += 1;
    } else if (doc.lifecycleStatus === "ACTIVE" && doc.ragStatus === "READY") {
      result.ACTIVE_READY += 1;
    } else if (
      doc.lifecycleStatus === "ARCHIVED" ||
      doc.ragStatus === "DISABLED"
    ) {
      result.ARCHIVED_DISABLED += 1;
    }
  }

  return result;
}

export function matchesDocumentStageFilter(
  doc: DocumentItem,
  filter: DocumentStageFilter
): boolean {
  switch (filter) {
    case "ALL":
      return true;
    case "DRAFT_NOT_INDEXED":
      return doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "NOT_INDEXED";
    case "DRAFT_PROCESSING":
      return doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "PROCESSING";
    case "DRAFT_FAILED":
      return doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "FAILED";
    case "ACTIVE_READY":
      return doc.lifecycleStatus === "ACTIVE" && doc.ragStatus === "READY";
    case "ARCHIVED_DISABLED":
      return (
        doc.lifecycleStatus === "ARCHIVED" || doc.ragStatus === "DISABLED"
      );
  }
}
