import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Shared pure-presentation class constants for Advisor and Admin document tables,
 * mobile cards, buttons, and unified Academic Flat modals. All colors and radii
 * reference CSS variables declared in `src/styles/globals.css`.
 */

export const DOC_EMPTY_STATE_CARD =
  "rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-10 text-center text-[13.5px] text-[#64748B]";

export const DOC_ERROR_STATE_CARD =
  "rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-7 text-center text-[13.5px] text-[#B91C1C]";

export const DOC_TABLE_HEAD =
  "sticky top-0 z-10 border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#64748B]";

export const DOC_TABLE_HEAD_CELL = "px-3.5 py-2.5";

export const DOC_TABLE_BODY = "divide-y divide-[#E2E8F0]";

export const DOC_TABLE_ROW =
  "group transition-colors duration-150 hover:bg-[#F8FAFC]";

export const DOC_TABLE_ROW_SELECTED =
  "group bg-[#EFF6FF]/75 transition-colors duration-150 hover:bg-[#EFF6FF]";

export const DOC_TABLE_CELL = "px-3.5 py-2.5";

export const DOC_SEARCH_INPUT =
  "h-9 w-full rounded-[6px] border border-[#E2E8F0] bg-white pl-9 pr-3 text-[13.5px] text-[#0F172A] placeholder:text-[#64748B] transition-[border-color,box-shadow] duration-150 focus:border-[#0E4DA4] focus:shadow-[inset_0_0_0_1px_#0E4DA4] focus:outline-none";

const DOC_BTN_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-[6px] font-medium whitespace-nowrap transition-[background-color,border-color,color] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-1 disabled:cursor-not-allowed";

export const DOC_BTN_ICON_ONLY = `${DOC_BTN_BASE} h-9 w-9 border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-50`;

export const DOC_BTN_HEADER_PRIMARY = cn(
  buttonVariants({ variant: "ink" }),
  "h-10 px-3.5 text-[15px] sm:h-9"
);

export const DOC_BTN_COMPACT_PRIMARY = cn(
  buttonVariants({ variant: "ink", size: "sm" }),
  "gap-1 px-2.5 py-0"
);

export const DOC_BTN_DRAWER_PRIMARY = cn(
  buttonVariants({ variant: "ink" }),
  "h-auto min-h-[42px] flex-1 gap-1.5 px-3.5 sm:h-9 sm:min-h-0"
);

export const DOC_BTN_ROW_NEUTRAL = `${DOC_BTN_BASE} h-8 border border-[#E2E8F0] bg-white px-2.5 text-[12.5px] text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50`;

export const DOC_BTN_ROW_ACTION_PRIMARY = `${DOC_BTN_BASE} h-8 px-2.5 text-[12.5px] font-medium text-[var(--ink-950)] hover:bg-slate-100 active:bg-slate-200 disabled:opacity-50`;

export const DOC_BTN_ROW_ACTION_DANGER = `${DOC_BTN_BASE} h-8 px-2.5 text-[12.5px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] active:bg-[#FEE2E2]/70 disabled:opacity-50`;

export const DOC_BTN_ROW_REVIEW_SUBTLE = `${DOC_BTN_BASE} h-8 border border-[#E2E8F0] bg-white px-2.5 text-[12.5px] font-medium text-[var(--ink-950)] hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50`;

export const DOC_BTN_MODAL_SECONDARY = `${DOC_BTN_BASE} h-9 border border-[var(--border-card-flat)] bg-white px-4 text-[13px] text-[var(--ink-950)] hover:bg-[var(--surface-subtle)] disabled:opacity-50`;

export const DOC_BTN_MODAL_PRIMARY = cn(
  buttonVariants({ variant: "ink" }),
  "disabled:bg-[var(--btn-disabled-bg)] disabled:text-[var(--btn-disabled-fg)] disabled:opacity-100"
);

export const DOC_BTN_MODAL_DANGER = `${DOC_BTN_BASE} h-9 bg-[var(--status-error-fg)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--status-error-hover)] disabled:opacity-55`;

export const DOC_BTN_MODAL_REJECT_OUTLINE = `${DOC_BTN_BASE} h-9 border border-[var(--border-card-flat)] bg-white px-3.5 text-[13px] text-[var(--status-error-fg)] hover:bg-[var(--status-error-bg)] disabled:opacity-50`;

export const DOC_MODAL_OVERLAY =
  "doc-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[var(--modal-overlay)] p-3 sm:p-4 backdrop-blur-[3px]";

export const DOC_MODAL_PANEL =
  "doc-modal-panel flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-card-flat)] border-t-2 border-t-[var(--navy-950)] bg-white [box-shadow:var(--shadow-floating)]";

export const DOC_MODAL_BODY =
  "doc-thin-scrollbar min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-5";

export const DOC_MODAL_FOOTER =
  "shrink-0 border-t border-[var(--border-card-flat)] bg-[var(--surface-subtle)] px-6 py-4";

export const DOC_MODAL_CLOSE_BTN =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ink-subtle)] transition-colors duration-[120ms] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-950)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-50 cursor-pointer";

export const DOC_MODAL_INPUT =
  "h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border-input)] bg-white px-3 text-[14px] text-[var(--ink-950)] placeholder:text-[var(--ink-subtle)] transition-[border-color,box-shadow] duration-[120ms] focus:border-[var(--cobalt-start)] focus:shadow-[inset_0_0_0_1px_var(--cobalt-start)] focus:outline-none disabled:bg-[var(--surface-subtle)]";

export const DOC_MODAL_TEXTAREA =
  "w-full rounded-[var(--radius-sm)] border border-[var(--border-input)] bg-white px-3 py-2 text-[14px] leading-relaxed text-[var(--ink-950)] placeholder:text-[var(--ink-subtle)] transition-[border-color,box-shadow] duration-[120ms] focus:border-[var(--cobalt-start)] focus:shadow-[inset_0_0_0_1px_var(--cobalt-start)] focus:outline-none disabled:bg-[var(--surface-subtle)]";

export const DOC_MODAL_CHECKBOX_ROW =
  "flex items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--border-row)] bg-[var(--surface-subtle)] px-3 py-2.5";
