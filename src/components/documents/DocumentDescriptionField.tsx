import { useState } from "react";
import {
  MAX_DOCUMENT_DESCRIPTION_LENGTH,
  normalizeDocumentDescription,
  validateDocumentDescription,
} from "@/validations/document.validation";
import { DOC_MODAL_TEXTAREA } from "./documentTableStyles";

interface DocumentDescriptionFieldProps {
  id: string;
  value: string;
  disabled: boolean;
  showError?: boolean;
  onChange: (value: string) => void;
  rows: number;
}

export function DocumentDescriptionField({
  id, value, disabled, showError, onChange, rows,
}: DocumentDescriptionFieldProps) {
  const [touched, setTouched] = useState(false);
  const length = Array.from(normalizeDocumentDescription(value)).length;
  const error = showError || touched || value ? validateDocumentDescription(value) : null;

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-semibold text-[var(--ink-950)]">
          Mô tả <span className="text-[var(--status-error-fg)]">*</span>
        </label>
        <span id={`${id}-count`} className="text-xs tabular-nums text-[var(--ink-subtle)]">
          {length.toLocaleString("vi-VN")}/{MAX_DOCUMENT_DESCRIPTION_LENGTH.toLocaleString("vi-VN")}
        </span>
      </div>
      <textarea
        id={id}
        rows={rows}
        required
        disabled={disabled}
        value={value}
        onChange={(e) => {
          setTouched(true);
          onChange(e.target.value);
        }}
        onBlur={() => setTouched(true)}
        onInvalid={(e) => {
          e.preventDefault();
          setTouched(true);
          e.currentTarget.focus();
        }}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error ${id}-count` : `${id}-count`}
        placeholder="Tóm tắt nội dung chính của tài liệu"
        className={DOC_MODAL_TEXTAREA}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-[13px] text-[var(--status-error-fg)]">
          {error}
        </p>
      )}
    </div>
  );
}
