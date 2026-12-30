import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCheck,
  MessageSquare,
  ShieldCheck,
} from "@/components/icons/hugeicons";
import {
  LIFECYCLE_DEMO_STATES,
  WORKFLOW_STAGES,
  type WorkflowStageItem,
} from "./homeSampleData";
import { ScrollReveal, STUDIO_EASE } from "./MotionPrimitives";

const STAGE_ICONS = {
  "ai-citation": BookOpen,
  "advisor-realtime": MessageSquare,
  "rag-governance": ShieldCheck,
} as const;

const RAG_SCHEMATIC_DETAILS = [
  {
    code: "Câu hỏi",
    title: "Nhận câu hỏi (tối đa 2.000 ký tự)",
    detail:
      "Giữ ngữ cảnh lịch sử hội thoại; khách hỏi thử 3 lượt, sinh viên không giới hạn.",
  },
  {
    code: "Lọc nguồn",
    title: "Chỉ truy xuất tài liệu đang hiệu lực",
    detail:
      "Hệ thống chỉ tìm trong các văn bản đã duyệt và xử lý thành công.",
  },
  {
    code: "Tô sáng",
    title: "Mở trang PDF / Markdown gốc",
    detail:
      "Gắn thẻ nguồn cuối câu trả lời và tự cuộn đến đúng đoạn điều khoản khớp.",
  },
] as const;

const DELIVERY_STEPS = ["Đang gửi", "Đã gửi", "Đã xem"] as const;

export type WorkflowAction =
  | { href: string; label: string }
  | { note: string };

interface InteractiveWorkflowStageProps {
  isDeckMode: boolean;
  activeWorkflowId: WorkflowStageItem["id"];
  onSelectWorkflowId: (id: WorkflowStageItem["id"]) => void;
  getWorkflowAction: (type: "chatbot" | "chat" | "portal") => WorkflowAction;
}

/**
 * Slide 3 (#quy-trinh): Interactive Architecture Workbench.
 * Lets reviewers inspect live RAG filtering, STOMP consultation states,
 * and the 5-state document governance lifecycle with real project logic.
 * Strictly follows the 3-size body typography scale (h2 28/32px, h3 16px, body 15px, meta/controls 13px).
 */
export function InteractiveWorkflowStage({
  isDeckMode,
  activeWorkflowId,
  onSelectWorkflowId,
  getWorkflowAction,
}: InteractiveWorkflowStageProps) {
  const shouldReduceMotion = useReducedMotion();
  const [ragStepIndex, setRagStepIndex] = useState(1);
  const [deliveryStepIndex, setDeliveryStepIndex] = useState(2);
  const [lifecycleIndex, setLifecycleIndex] = useState(3); // Start on ACTIVE / READY

  const activeWorkflow =
    WORKFLOW_STAGES.find((stage) => stage.id === activeWorkflowId) ??
    WORKFLOW_STAGES[0];
  const activeRagDetail = RAG_SCHEMATIC_DETAILS[ragStepIndex];
  const activeLifecycle = LIFECYCLE_DEMO_STATES[lifecycleIndex];
  const activeAction = getWorkflowAction(activeWorkflow.actionType);

  return (
    <section
      id="quy-trinh"
      className={
        isDeckMode
          ? "min-h-full bg-[#F6F8FC] flex flex-col justify-center pt-18 pb-6"
          : "scroll-mt-16 bg-[#F6F8FC] py-14 sm:py-16"
      }
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="max-w-2xl">
            <h2 className="font-display text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] leading-[1.2] text-[#0B1A33]">
              Kết hợp tra cứu tự động và tư vấn con người
            </h2>
            <p className="mt-2 text-[15px] leading-[1.55] text-[#4E617D]">
              Khách được hỏi AI tối đa 3 lượt. Sinh viên đăng nhập để hỏi không giới hạn và nhắn tin với tư vấn viên.
            </p>
          </div>
        </ScrollReveal>

        <div className="mt-6 lg:mt-8 grid grid-cols-1 gap-7 border-t border-[#DCE4F0] pt-6 min-[860px]:grid-cols-12 min-[860px]:gap-9">
          {/* Interactive Left Stage Rail */}
          <div
            role="tablist"
            aria-label="Quy trình hoạt động của hệ thống"
            className="divide-y divide-[#DCE4F0] border-b border-[#DCE4F0] min-[860px]:col-span-5 min-[860px]:border-b-0"
          >
            {WORKFLOW_STAGES.map((stage) => {
              const isSelected = stage.id === activeWorkflow.id;
              const Icon = STAGE_ICONS[stage.id];
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectWorkflowId(stage.id)}
                  className={`relative w-full py-4.5 pl-5 pr-4 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] ${
                    isSelected ? "bg-white/85" : "hover:bg-white/50"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="workflow-active-rail"
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.22,
                        ease: STUDIO_EASE,
                      }}
                      aria-hidden="true"
                      className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[#0E4DA4]"
                    />
                  )}
                  <div className="flex items-start gap-3.5">
                    <Icon
                      className={`mt-0.5 h-5 w-5 shrink-0 transition-colors duration-150 ${
                        isSelected ? "text-[#0E4DA4]" : "text-[#5B6E8A]"
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-display text-[16px] font-semibold leading-[1.32] text-[#0B1A33]">
                        {stage.title}
                      </h3>
                      <p className="mt-1.5 text-[15px] leading-[1.55] text-[#4E617D]">
                        {stage.summary}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Live Interactive Architectural Workbench */}
          <div className="min-[860px]:col-span-7">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-[#DCE4F0] bg-white p-5 sm:p-7 shadow-[0_12px_32px_rgba(11,26,51,0.04)]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeWorkflow.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: STUDIO_EASE }}
                >
                  <h3 className="font-display text-[16px] font-semibold leading-[1.32] text-[#0B1A33]">
                    {activeWorkflow.detailHeadline}
                  </h3>
                  <p className="mt-2 text-[15px] leading-[1.58] text-[#4E617D]">
                    {activeWorkflow.detailDescription}
                  </p>

                  {/* Interactive Stage 1: RAG Citation Pipeline */}
                  {activeWorkflow.id === "ai-citation" && (
                    <div className="mt-5 border-t border-[#DCE4F0] pt-5">
                      <div
                        role="tablist"
                        aria-label="Các bước truy xuất RAG"
                        className="inline-flex flex-wrap items-center rounded-xl border border-[#C5D2E6] bg-[#F6F8FC] p-1"
                      >
                        {RAG_SCHEMATIC_DETAILS.map((item, idx) => {
                          const selected = idx === ragStepIndex;
                          return (
                            <button
                              key={item.code}
                              type="button"
                              role="tab"
                              aria-selected={selected}
                              onClick={() => setRagStepIndex(idx)}
                              className={`relative min-h-9 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] ${
                                selected
                                  ? "text-white"
                                  : "text-[#3B4D66] hover:text-[#0B1A33]"
                              }`}
                            >
                              {selected && (
                                <motion.span
                                  layoutId="rag-step-pill"
                                  transition={{
                                    duration: shouldReduceMotion ? 0 : 0.2,
                                    ease: STUDIO_EASE,
                                  }}
                                  aria-hidden="true"
                                  className="absolute inset-0 rounded-lg bg-[#0E4DA4] shadow-[0_1px_3px_rgba(11,26,51,0.16)]"
                                />
                              )}
                              <span className="relative z-10 tabular-nums">
                                {idx + 1}. {item.code}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-4 rounded-xl bg-[#F6F8FC] p-4 border-l-2 border-[#0E4DA4]">
                        <p className="text-[13px] font-semibold text-[#0E4DA4]">
                          {activeRagDetail.title}
                        </p>
                        <p className="mt-1.5 text-[15px] leading-[1.58] text-[#0B1A33]">
                          {activeRagDetail.detail}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Interactive Stage 2: STOMP Real-time Chat Preview */}
                  {activeWorkflow.id === "advisor-realtime" && (
                    <div className="mt-5 border-t border-[#DCE4F0] pt-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#4E617D]">
                          Trạng thái tin nhắn thời gian thực
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDeliveryStepIndex((prev) => (prev + 1) % DELIVERY_STEPS.length)
                          }
                          className="min-h-9 rounded-lg border border-[#C5D2E6] bg-[#F6F8FC] px-3 py-1.5 text-[13px] font-semibold text-[#0E4DA4] transition-colors duration-150 hover:bg-[#E7EFFB] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4]"
                        >
                          Đổi trạng thái ({DELIVERY_STEPS[deliveryStepIndex]})
                        </button>
                      </div>

                      <div className="space-y-2.5 rounded-xl bg-[#F6F8FC] p-4">
                        <div className="flex justify-end">
                          <div className="max-w-[85%] rounded-xl rounded-tr-xs bg-[#0E4DA4] px-3.5 py-2.5 text-[14.5px] leading-[1.5] text-white">
                            <p>Thầy/Cô cho em hỏi thủ tục xin chuyển ngành học kỳ tới ạ.</p>
                            <div className="mt-1 flex items-center justify-end gap-1 text-[12.5px] text-[#C0CDE2]">
                              {deliveryStepIndex === 2 ? (
                                <CheckCheck className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                              ) : (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{DELIVERY_STEPS[deliveryStepIndex]}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-start">
                          <div className="max-w-[88%] rounded-xl rounded-tl-xs border border-[#DCE4F0] bg-white px-3.5 py-2.5 text-[14.5px] leading-[1.5] text-[#0B1A33]">
                            <p className="text-[13px] font-semibold text-[#0E4DA4]">
                              Tư vấn viên Phòng Đào tạo
                            </p>
                            <p className="mt-1">
                              Em chuẩn bị bảng điểm tích lũy và đơn chuyển ngành trước tuần ĐKMH nhé.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Interactive Stage 3: 5-State Document Governance Simulator */}
                  {activeWorkflow.id === "rag-governance" && (
                    <div className="mt-5 border-t border-[#DCE4F0] pt-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div
                          role="tablist"
                          aria-label="Mô phỏng 5 trạng thái tài liệu"
                          className="inline-flex flex-wrap gap-1 rounded-xl border border-[#C5D2E6] bg-[#F6F8FC] p-1"
                        >
                          {LIFECYCLE_DEMO_STATES.map((state, idx) => {
                            const selected = idx === lifecycleIndex;
                            return (
                              <button
                                key={state.id}
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                onClick={() => setLifecycleIndex(idx)}
                                className={`relative min-h-10 sm:min-h-9 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] ${
                                  selected
                                    ? "text-white"
                                    : "text-[#3B4D66] hover:text-[#0B1A33]"
                                }`}
                              >
                                {selected && (
                                  <motion.span
                                    layoutId="lifecycle-demo-pill"
                                    transition={{
                                      duration: shouldReduceMotion ? 0 : 0.2,
                                      ease: STUDIO_EASE,
                                    }}
                                    aria-hidden="true"
                                    className="absolute inset-0 rounded-lg bg-[#0E4DA4] shadow-[0_1px_3px_rgba(11,26,51,0.16)]"
                                  />
                                )}
                                <span className="relative z-10">{state.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#F6F8FC] p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4F0] pb-2.5">
                          <span className="text-[13px] font-semibold text-[#0B1A33]">
                            Trạng thái: {activeLifecycle.label}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${
                              activeLifecycle.ragLive
                                ? "text-[#0E7C5B]"
                                : "text-[#4E617D]"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-2 w-2 rounded-full ${
                                activeLifecycle.ragLive
                                  ? "bg-[#0E7C5B]"
                                  : "bg-[#8C9FB8]"
                              }`}
                            />
                            {activeLifecycle.ragLive
                              ? "Chatbot đang truy xuất tài liệu này"
                              : "Tạm cách ly khỏi câu trả lời AI"}
                          </span>
                        </div>

                        <dl className="space-y-1.5 text-[14px] leading-[1.5]">
                          <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-1">
                            <dt className="text-[13px] font-semibold text-[#4E617D] pt-0.5">
                              Tư vấn viên
                            </dt>
                            <dd className="text-[#0B1A33]">{activeLifecycle.advisorRole}</dd>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-1">
                            <dt className="text-[13px] font-semibold text-[#4E617D] pt-0.5">
                              Quản trị viên
                            </dt>
                            <dd className="text-[#0B1A33]">{activeLifecycle.adminRole}</dd>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-1">
                            <dt className="text-[13px] font-semibold text-[#4E617D] pt-0.5">
                              Hệ thống AI
                            </dt>
                            <dd className="text-[#3B4D66]">{activeLifecycle.aiEffect}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#DCE4F0] pt-4">
                {"href" in activeAction ? (
                  <Link
                    href={activeAction.href}
                    className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0E4DA4] hover:text-[#0A3C82] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] rounded-sm"
                  >
                    <span>{activeAction.label}</span>
                    <ArrowUpRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                ) : (
                  <span className="text-[13px] font-medium text-[#4E617D]">
                    {activeAction.note}
                  </span>
                )}
                {activeWorkflow.id === "rag-governance" && (
                  <button
                    type="button"
                    onClick={() =>
                      setLifecycleIndex((prev) => (prev + 1) % LIFECYCLE_DEMO_STATES.length)
                    }
                    className="text-[13px] font-semibold text-[#3B4D66] hover:text-[#0E4DA4] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] rounded-sm"
                  >
                    Chuyển bước kế tiếp →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
