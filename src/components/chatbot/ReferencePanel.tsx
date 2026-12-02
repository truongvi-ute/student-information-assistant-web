import { useMemo } from "react";
import { BookOpen, Eye, FileText, X } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";
import type { AiCitationResponse } from "@/types/chatbot";

export interface GroupedCitationDocument {
  key: string;
  documentId: string | null;
  sourceTitle: string;
  originalFilename: string | null;
  maxScore: number | null;
  chunks: AiCitationResponse[];
}

interface ReferencePanelProps {
  citations: AiCitationResponse[];
  onClose: () => void;
  onOpenDocument?: (
    group: GroupedCitationDocument,
    focusedChunk?: AiCitationResponse
  ) => void;
}

export function groupCitationsByDocument(
  citations: AiCitationResponse[]
): GroupedCitationDocument[] {
  const map = new Map<string, GroupedCitationDocument>();

  for (const citation of citations) {
    const key = citation.documentId
      ? `doc:${citation.documentId}`
      : `title:${citation.sourceTitle.trim().toLowerCase()}`;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        documentId: citation.documentId,
        sourceTitle: citation.sourceTitle,
        originalFilename: citation.originalFilename ?? null,
        maxScore: citation.relevanceScore,
        chunks: [citation],
      });
      continue;
    }

    if (!existing.originalFilename && citation.originalFilename) {
      existing.originalFilename = citation.originalFilename;
    }
    existing.chunks.push(citation);
    if (citation.relevanceScore != null) {
      existing.maxScore =
        existing.maxScore == null
          ? citation.relevanceScore
          : Math.max(existing.maxScore, citation.relevanceScore);
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const scoreA = a.maxScore ?? -1;
    const scoreB = b.maxScore ?? -1;
    return scoreB - scoreA;
  });
}

export function ReferencePanel({
  citations,
  onClose,
  onOpenDocument,
}: ReferencePanelProps) {
  const groupedDocuments = useMemo(
    () => groupCitationsByDocument(citations),
    [citations]
  );

  return (
    <aside className="flex h-full w-full flex-col border-l border-[#D3DFF0] bg-[#F8FAFD] @[960px]:w-72">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#D3DFF0] bg-white/90 backdrop-blur-md px-4">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="font-display truncate text-sm font-semibold text-[#0B1A33]">
            Nguồn tài liệu tham khảo
          </h2>
          {groupedDocuments.length > 0 && (
            <span className="shrink-0 text-[13px] font-semibold text-[#0E4DA4] tabular-nums">
              ({groupedDocuments.length})
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Đóng tài liệu tham khảo"
          className="h-8 w-8 shrink-0 text-[#4E617D] hover:bg-[#EEF3FA]"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {groupedDocuments.length === 0 ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white p-5 text-center">
            <FileText className="mx-auto mb-3 h-7 w-7 text-[var(--ink-subtle)]" />
            <p className="text-[13px] leading-relaxed text-[var(--ink-muted-hero)]">
              Tài liệu liên quan sẽ xuất hiện tại đây khi câu trả lời có nguồn tham khảo.
            </p>
          </div>
        ) : (
          groupedDocuments.map((group) => (
            <div
              key={group.key}
              className="rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white p-3.5 text-left"
            >
              <div className="flex items-start gap-2.5">
                <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
                <div className="min-w-0 flex-1">
                  <p
                    className="[overflow-wrap:anywhere] text-[14px] font-semibold leading-snug text-[var(--ink-950)]"
                    title={group.sourceTitle}
                  >
                    {group.sourceTitle}
                  </p>
                  <p className="mt-1 text-[13px] text-[var(--ink-muted-hero)] tabular-nums">
                    {group.chunks.length} đoạn liên quan
                    {group.maxScore != null
                      ? ` · ${Math.round(group.maxScore * 100)}% phù hợp`
                      : ""}
                  </p>
                </div>
              </div>

              {group.documentId && onOpenDocument && (
                <button
                  type="button"
                  onClick={() => onOpenDocument(group)}
                  className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--cobalt-start)] px-2.5 text-[13px] font-semibold text-white transition-colors duration-[120ms] hover:bg-[var(--cobalt-hover)] active:bg-[var(--cobalt-active)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Xem &amp; đánh dấu trong tài liệu</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
