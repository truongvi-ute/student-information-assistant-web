import { Fragment, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { DocumentItem } from "@/types/document";

export type DocumentStageFilter =
  | "ALL"
  | "DRAFT_NOT_INDEXED"
  | "DRAFT_PROCESSING"
  | "DRAFT_FAILED"
  | "ACTIVE_READY"
  | "ARCHIVED_DISABLED";

interface StageMeta {
  id: DocumentStageFilter;
  label: string;
  dotClass: string;
}

const PIPELINE_STAGES: StageMeta[] = [
  { id: "ALL", label: "Tất cả", dotClass: "bg-[var(--cobalt-start)]" },
  { id: "DRAFT_NOT_INDEXED", label: "Bản nháp", dotClass: "bg-[var(--ink-subtle)]" },
  { id: "DRAFT_PROCESSING", label: "Đang nạp RAG", dotClass: "bg-[var(--cobalt-start)]" },
  { id: "DRAFT_FAILED", label: "Lỗi RAG", dotClass: "bg-[var(--status-error-fg)]" },
  { id: "ACTIVE_READY", label: "Đang hoạt động", dotClass: "bg-[var(--status-active-fg)]" },
  { id: "ARCHIVED_DISABLED", label: "Ngừng dùng", dotClass: "bg-[var(--ink-subtle)]" },
];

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

interface DocumentPipelineBarProps {
  documents: DocumentItem[];
  activeFilter: DocumentStageFilter;
  onSelectFilter: (filter: DocumentStageFilter) => void;
  layoutIdPrefix: string;
}

/**
 * Interactive 5-state document lifecycle pipeline bar mirroring the exact
 * backend matrix (DRAFT/NOT_INDEXED -> PROCESSING/FAILED -> ACTIVE/READY -> ARCHIVED/DISABLED).
 */
export function DocumentPipelineBar({
  documents,
  activeFilter,
  onSelectFilter,
  layoutIdPrefix,
}: DocumentPipelineBarProps) {
  const shouldReduceMotion = useReducedMotion();

  const counts = useMemo(() => {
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
  }, [documents]);

  return (
    <div
      role="tablist"
      aria-label="Lọc theo vòng đời 5 trạng thái tài liệu"
      className="doc-thin-scrollbar flex items-center gap-1 overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white p-1"
    >
      {PIPELINE_STAGES.map((stage, idx) => {
        const count = counts[stage.id];
        const isActive = activeFilter === stage.id;
        const isFailedHighlight = stage.id === "DRAFT_FAILED" && count > 0;

        const textColorClass = isFailedHighlight
          ? "text-[var(--status-error-fg)] font-semibold"
          : isActive
            ? "text-[var(--cobalt-start)] font-semibold"
            : count === 0
              ? "text-[var(--ink-subtle)] hover:text-[var(--ink-950)]"
              : "text-[var(--ink-muted-hero)] hover:text-[var(--ink-950)]";

        const inactiveFailedBgClass =
          !isActive && isFailedHighlight
            ? "bg-[var(--status-error-bg)] hover:brightness-95"
            : !isActive
              ? "hover:bg-[var(--surface-subtle)]"
              : "";

        const activeBgClass = isFailedHighlight
          ? "bg-[var(--status-error-bg)]"
          : "bg-[var(--inbox-active-bg)]";

        const countColorClass = isFailedHighlight
          ? "font-semibold text-[var(--status-error-fg)]"
          : isActive
            ? "font-semibold text-[var(--cobalt-start)]"
            : count === 0
              ? "font-normal text-[var(--ink-subtle)]"
              : "font-semibold text-[var(--ink-950)]";

        return (
          <Fragment key={stage.id}>
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectFilter(stage.id)}
              className={`relative inline-flex min-h-9 shrink-0 items-center gap-2 rounded-[var(--radius-xs)] px-3 py-1.5 text-[13px] font-medium transition-colors duration-[120ms] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${textColorClass} ${inactiveFailedBgClass}`}
            >
              {isActive && (
                <motion.span
                  layoutId={`${layoutIdPrefix}-stage-active`}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.16,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-[var(--radius-xs)] ${activeBgClass}`}
                />
              )}
              <span
                aria-hidden="true"
                className={`relative z-10 h-2 w-2 rounded-full ${stage.dotClass}`}
              />
              <span className="relative z-10">{stage.label}</span>
              <span className={`relative z-10 text-[12px] tabular-nums ${countColorClass}`}>
                {count}
              </span>
            </button>
            {idx === 0 && (
              <span
                aria-hidden="true"
                className="mx-0.5 hidden h-5 w-px shrink-0 bg-[var(--border-card-flat)] sm:block"
              />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
