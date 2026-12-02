/**
 * Shared pure-presentation class constants for Advisor and Admin document tables,
 * mobile cards, buttons, and unified Academic Flat modals. All colors and radii
 * reference CSS variables declared in `src/styles/globals.css`.
 */

export const DOC_CARD_SURFACE =
  "overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white";

export const DOC_EMPTY_STATE_CARD =
  "rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white px-4 py-10 text-center text-[13px] text-[var(--ink-muted-hero)]";

export const DOC_ERROR_STATE_CARD =
  "rounded-[var(--radius-md)] border border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] px-4 py-7 text-center text-[13px] text-[var(--status-error-fg)]";

export const DOC_TABLE_HEAD =
  "border-b border-[var(--border-card-flat)] bg-[var(--surface-subtle)] text-[12px] font-semibold tracking-[0.01em] text-[var(--ink-subtle)]";

export const DOC_TABLE_HEAD_CELL = "px-3.5 py-3";

export const DOC_TABLE_BODY = "divide-y divide-[var(--border-row)]";

export const DOC_TABLE_ROW =
  "transition-colors duration-[120ms] hover:bg-[var(--surface-subtle)]";

export const DOC_TABLE_CELL = "px-3.5 py-3.5";

export const DOC_MOBILE_CARD =
  "space-y-3 rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white p-4";

export const DOC_SEARCH_INPUT =
  "h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border-input)] bg-white pl-10 pr-3.5 text-[13.5px] text-[var(--ink-950)] placeholder:text-[var(--ink-subtle)] transition-[border-color,box-shadow] duration-[120ms] focus:border-[var(--cobalt-start)] focus:shadow-[inset_0_0_0_1px_var(--cobalt-start)] focus:outline-none";

const DOC_BTN_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-sm)] font-medium whitespace-nowrap transition-[background-color,border-color,color] duration-[120ms] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-1 disabled:cursor-not-allowed";

export const DOC_BTN_HEADER_SECONDARY = `${DOC_BTN_BASE} h-9 border border-[var(--border-card-flat)] bg-white px-3.5 text-[13px] text-[var(--ink-950)] hover:bg-[var(--surface-subtle)] disabled:opacity-50`;

export const DOC_BTN_HEADER_PRIMARY = `${DOC_BTN_BASE} h-9 bg-[var(--cobalt-start)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--cobalt-hover)] active:bg-[var(--cobalt-active)] disabled:opacity-55`;

export const DOC_BTN_ROW_NEUTRAL = `${DOC_BTN_BASE} h-8 border border-[var(--border-card-flat)] bg-white px-2.5 text-[12px] text-[var(--ink-950)] hover:bg-[var(--surface-subtle)] disabled:opacity-50`;

export const DOC_BTN_ROW_DANGER_SUBTLE = `${DOC_BTN_BASE} h-8 border border-[var(--border-card-flat)] bg-white px-2.5 text-[12px] text-[var(--status-error-fg)] hover:bg-[var(--status-error-bg)] disabled:opacity-50`;

export const DOC_BTN_ROW_PRIMARY = `${DOC_BTN_BASE} h-8 bg-[var(--cobalt-start)] px-3 text-[12px] font-semibold text-white hover:bg-[var(--cobalt-hover)] active:bg-[var(--cobalt-active)] disabled:opacity-50`;

export const DOC_BTN_MOBILE_MODIFIER = "min-h-10 h-10 w-full text-[13px]";

export const DOC_BTN_MODAL_SECONDARY = `${DOC_BTN_BASE} h-9 border border-[var(--border-card-flat)] bg-white px-4 text-[13px] text-[var(--ink-950)] hover:bg-[var(--surface-subtle)] disabled:opacity-50`;

export const DOC_BTN_MODAL_PRIMARY = `${DOC_BTN_BASE} h-9 bg-[var(--cobalt-start)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--cobalt-hover)] active:bg-[var(--cobalt-active)] disabled:bg-[var(--btn-disabled-bg)] disabled:text-[var(--btn-disabled-fg)] disabled:opacity-100`;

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
