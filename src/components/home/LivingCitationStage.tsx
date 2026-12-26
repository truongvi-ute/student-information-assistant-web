import { useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Crosshair,
  FileText,
  Sparkles,
} from "@/components/icons/hugeicons";
import { ROUTES } from "@/routes";
import { HOME_CITATION_SAMPLES } from "./homeSampleData";
import {
  LivingFolioSheet,
  ScrollReveal,
  STUDIO_EASE,
} from "./MotionPrimitives";

interface LivingCitationStageProps {
  isDeckMode: boolean;
  activeSampleId: string;
  onSelectSampleId: (id: string) => void;
  userRole?: string;
}

/**
 * Slide 2 (#kiem-chung): Living 2.5D Citation Folio with inline [1] trigger,
 * hairline SVG spine connector, and flat resting Vietnamese typography.
 * Strictly obeys the 3-size body scale: h2 (28/32px), body/list (15px), meta/controls (13px).
 */
export function LivingCitationStage({
  isDeckMode,
  activeSampleId,
  onSelectSampleId,
  userRole,
}: LivingCitationStageProps) {
  const shouldReduceMotion = useReducedMotion();
  const [highlightPulse, setHighlightPulse] = useState(0);
  const folioRegionRef = useRef<HTMLDivElement | null>(null);

  const activeSample =
    HOME_CITATION_SAMPLES.find((item) => item.id === activeSampleId) ??
    HOME_CITATION_SAMPLES[0];

  const normalizedRole = userRole?.toUpperCase();
  const actionHref =
    normalizedRole === "ADMIN"
      ? ROUTES.ADMIN.DOCUMENTS
      : normalizedRole === "ADVISOR"
        ? ROUTES.ADVISOR.DOCUMENTS
        : {
            pathname: ROUTES.PUBLIC.CHATBOT,
            query: { q: activeSample.question },
          };
  const actionLabel =
    normalizedRole === "ADMIN"
      ? "Quản lý kho tài liệu"
      : normalizedRole === "ADVISOR"
        ? "Quản lý tài liệu của tôi"
        : "Thử hỏi trong Chatbot";

  const handleReplayHighlight = () => {
    setHighlightPulse((prev) => prev + 1);
    if (typeof window !== "undefined" && window.innerWidth < 860) {
      folioRegionRef.current?.scrollIntoView({
        behavior: shouldReduceMotion ? "auto" : "smooth",
        block: "nearest",
      });
    }
  };

  return (
    <section
      id="kiem-chung"
      className={
        isDeckMode
          ? "min-h-full bg-[#EEF3FA] flex flex-col justify-center pt-18 pb-6"
          : "scroll-mt-16 border-t border-[#DCE4F0] bg-[#EEF3FA] py-14 sm:py-16"
      }
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <h2 className="font-display text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] leading-[1.2] text-[#0B1A33]">
                Kiểm chứng câu trả lời ngay trên văn bản gốc
              </h2>
              <p className="mt-2 text-[15px] leading-[1.55] text-[#4E617D]">
                Minh họa cách SIA gắn thẻ nguồn và tô sáng trực tiếp đoạn khớp trên tài liệu gốc.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Chọn kịch bản văn bản minh họa"
              className="grid grid-cols-1 gap-1 sm:inline-flex sm:flex-nowrap sm:gap-0 shrink-0 w-full sm:w-auto rounded-xl border border-[#C5D2E6] bg-white p-1 shadow-[0_1px_2px_rgba(11,26,51,0.04)]"
            >
              {HOME_CITATION_SAMPLES.map((sample) => {
                const isActive = sample.id === activeSample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      onSelectSampleId(sample.id);
                      setHighlightPulse((prev) => prev + 1);
                    }}
                    className={`relative w-full sm:w-auto sm:flex-initial min-h-10 rounded-lg px-3.5 py-2 text-center text-[13px] font-medium leading-[1.35] transition-colors duration-150 cursor-pointer whitespace-normal sm:whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] focus-visible:ring-offset-1 ${
                      isActive ? "text-white" : "text-[#3B4D66] hover:text-[#0B1A33]"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="home-sample-active-pill"
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.22,
                          ease: STUDIO_EASE,
                        }}
                        className="absolute inset-0 rounded-lg bg-[#0E4DA4] shadow-[0_1px_3px_rgba(11,26,51,0.16)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{sample.tabLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        {/* Interactive Split Citation Sheet */}
        <div className="relative mt-5 grid grid-cols-1 overflow-visible rounded-2xl border border-[#C5D2E6] bg-white shadow-[0_16px_42px_rgba(11,26,51,0.06)] min-[860px]:grid-cols-12">
          {/* Simulated Q&A Side */}
          <div className="flex flex-col justify-between p-5 sm:p-6 min-[860px]:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSample.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: STUDIO_EASE }}
                className="space-y-4"
              >
                <div className="rounded-xl bg-[#EEF3FA] px-4 py-3 text-[#0B1A33]">
                  <p className="text-[13px] font-semibold text-[#4E617D]">
                    Câu hỏi sinh viên
                  </p>
                  <p className="mt-1 text-[15px] font-medium leading-[1.55]">
                    {activeSample.question}
                  </p>
                </div>

                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13px] font-bold text-[#0B1A33]">
                      SIA
                    </p>
                    <span className="rounded bg-[#E7EFFB] px-1.5 py-0.5 text-[11.5px] font-semibold text-[#0E4DA4]">
                      Trợ lý AI
                    </span>
                  </div>

                  <p className="mt-2 text-[15px] leading-[1.6] text-[#0B1A33]">
                    {activeSample.answerSummary}
                  </p>
                  <ul className="mt-2.5 space-y-1.5 border-l-2 border-[#C5D2E6] pl-4 text-[14.5px] leading-[1.55] text-[#3B4D66]">
                    {activeSample.answerBullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#DCE4F0] pt-3">
                    <button
                      type="button"
                      onClick={handleReplayHighlight}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-[#F5D08A] bg-[#FFFBEB] px-2.5 py-1 text-[12.5px] font-medium text-[#92400E] transition-colors duration-150 hover:bg-[#FDE68A]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
                      <span className="max-w-[230px] truncate">
                        {activeSample.sourceTitle}
                      </span>
                      <span className="shrink-0 font-semibold text-[#92400E] tabular-nums">
                        {activeSample.chunkCount} đoạn
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReplayHighlight}
                      className="px-2 py-1 text-[12.5px] font-semibold text-[#0E4DA4] hover:underline cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4]"
                    >
                      Nguồn thông tin (1)
                    </button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE4F0] pt-4">
              <span className="text-[13px] text-[#4E617D]">
                Ví dụ minh họa từ văn bản nguồn
              </span>
              <Link
                href={actionHref}
                className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0E4DA4] hover:text-[#0A3C82] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] rounded-sm"
              >
                <span>{actionLabel}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Hairline curved SVG spine bridge connecting citation trigger to original sheet */}
          <svg
            aria-hidden="true"
            viewBox="0 0 80 120"
            className="pointer-events-none hidden min-[860px]:block absolute left-[58.333%] top-1/2 z-20 h-28 w-14 -translate-x-1/2 -translate-y-1/2 text-[#0E4DA4]"
            fill="none"
          >
            <motion.path
              key={`bridge-${activeSample.id}-${highlightPulse}`}
              d="M6 26 C 34 26, 46 84, 74 84"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              strokeOpacity="0.45"
              initial={shouldReduceMotion ? false : { pathLength: 0, opacity: 0.2 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.42, ease: STUDIO_EASE }}
            />
            <circle cx="6" cy="26" r="3" fill="#0E4DA4" fillOpacity="0.65" />
            <circle cx="74" cy="84" r="3" fill="#0E4DA4" fillOpacity="0.65" />
          </svg>

          {/* Right 2.5D Living Folio Sheet (Settles completely flat for crisp Vietnamese reading) */}
          <LivingFolioSheet
            sheetKey={`${activeSample.id}-sheet`}
            className="rounded-b-2xl min-[860px]:rounded-b-none min-[860px]:rounded-r-2xl border-t border-[#DCE4F0] p-5 sm:p-6 min-[860px]:border-l min-[860px]:border-t-0"
          >
            <div ref={folioRegionRef}>
              {/* Header mô phỏng DocumentHighlightViewerModal */}
              <div className="flex items-start gap-2.5 border-b border-[#DCE4F0] pb-3.5">
                <FileText
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#0E4DA4]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="font-display truncate text-[15.5px] font-semibold leading-[1.32] text-[#0B1A33]">
                    {activeSample.sourceTitle}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-[#4E617D]">
                    <span className="[overflow-wrap:anywhere]">
                      {activeSample.originalFilename}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-[#F5D08A] bg-[#FFFBEB] px-1.5 py-0.5 text-[11px] font-medium text-[#92400E] tabular-nums">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      {activeSample.chunkCount} đoạn trích
                    </span>
                  </div>
                </div>
              </div>

              {/* Thanh điều hướng đoạn khớp mô phỏng PdfHighlightViewer */}
              <div className="mt-3.5 flex flex-wrap items-center justify-start gap-2 rounded-lg border border-[#DCE4F0] bg-[#F8FAFC] px-3 py-1.5 text-[12px] text-[#3B4D66]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#0B1A33] tabular-nums">
                  <Crosshair className="h-3.5 w-3.5 text-[#0E4DA4]" aria-hidden="true" />
                  <span>
                    Đoạn 1/{activeSample.chunkCount}
                    {activeSample.pageNumber ? ` · Tr. ${activeSample.pageNumber}` : ""}
                  </span>
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-[#DCE4F0] border-l-4 border-l-[#D97706] bg-white p-4 text-[14.5px] leading-[1.62] text-[#3B4D66] [overflow-wrap:anywhere]">
                <div className="mb-1.5">
                  <span className="inline-block rounded bg-[#FDE68A] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#92400E]">
                    Đoạn trích đang chọn
                  </span>
                </div>
                <p>
                  <span>{activeSample.excerptBefore}</span>
                  <mark
                    key={`mark-${activeSample.id}-${highlightPulse}`}
                    className="folio-highlight-sweep inline rounded-xs px-1 py-0.5 font-medium text-[#0B1A33]"
                  >
                    {activeSample.excerptHighlight}
                  </mark>
                  <span>{activeSample.excerptAfter}</span>
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between text-[12.5px] text-[#4E617D]">
              <span>Bấm thẻ nguồn trong Chatbot sẽ mở cửa sổ xem PDF / Markdown gốc có tô sáng.</span>
            </div>
          </LivingFolioSheet>
        </div>
      </div>
    </section>
  );
}
