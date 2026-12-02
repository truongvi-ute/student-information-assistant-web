import React, { useRef, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  isError?: boolean;
  length?: number;
}

export const OtpInput: React.FC<OtpInputProps> = ({
  value,
  onChange,
  disabled = false,
  isError = false,
  length = 6,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const hasAutoFocused = useRef(false);

  // Split value into individual character array
  const digits = Array.from({ length }, (_, i) => value[i] || "");

  // Auto-focus first input once on initial mount when enabled
  useEffect(() => {
    if (!disabled && !hasAutoFocused.current && inputRefs.current[0]) {
      hasAutoFocused.current = true;
      inputRefs.current[0].focus();
    }
  }, [disabled]);

  const handleChange = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    // Extract only digits
    const cleaned = rawVal.replace(/\D/g, "");

    if (!cleaned) {
      // User cleared input
      const newDigits = [...digits];
      newDigits[index] = "";
      onChange(newDigits.join(""));
      return;
    }

    if (cleaned.length === 1) {
      // Single digit entered
      const newDigits = [...digits];
      newDigits[index] = cleaned;
      onChange(newDigits.join(""));

      // Auto-advance to next input
      if (index < length - 1) {
        inputRefs.current[index + 1]?.focus();
      }
    } else if (digits[index] && cleaned.length === 2) {
      // User typed 1 digit into an already-filled box without selection
      const nextDigit = cleaned[0] === digits[index] ? cleaned[1] : cleaned[0];
      const newDigits = [...digits];
      newDigits[index] = nextDigit;
      onChange(newDigits.join(""));

      if (index < length - 1) {
        inputRefs.current[index + 1]?.focus();
      }
    } else {
      // Multiple digits entered (paste or browser autofill)
      handleMultiDigits(cleaned, cleaned.length >= length ? 0 : index);
    }
  };

  const handleMultiDigits = (pastedDigits: string, startIndex: number) => {
    const newDigits = [...digits];
    for (let i = 0; i < pastedDigits.length && startIndex + i < length; i++) {
      newDigits[startIndex + i] = pastedDigits[i];
    }
    const combined = newDigits.join("");
    onChange(combined);

    // Focus next available empty box or last box
    const nextIndex = Math.min(startIndex + pastedDigits.length, length - 1);
    inputRefs.current[nextIndex]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (!digits[index] && index > 0) {
        // Current box is empty, jump to previous box and clear it
        const newDigits = [...digits];
        newDigits[index - 1] = "";
        onChange(newDigits.join(""));
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < length - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>, index: number) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData("text/plain");
    const cleaned = pastedText.replace(/\D/g, "").slice(0, length);
    if (cleaned) {
      handleMultiDigits(cleaned, cleaned.length >= length ? 0 : index);
    }
  };

  return (
    <div
      className="flex items-center justify-center gap-2 sm:gap-3 w-full"
      role="group"
      aria-label={`Nhập mã xác thực OTP ${length} chữ số`}
    >
      {Array.from({ length }).map((_, idx) => {
        const isFilled = Boolean(digits[idx]);
        return (
          <motion.div
            key={idx}
            animate={
              shouldReduceMotion
                ? undefined
                : { scale: isFilled ? [0.95, 1.04, 1] : 1 }
            }
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 min-w-0 max-w-[46px] sm:max-w-[54px]"
          >
            <input
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={idx === 0 ? "one-time-code" : "off"}
              value={digits[idx]}
              disabled={disabled}
              aria-invalid={isError}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => handleChange(idx, e)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={(e) => handlePaste(e, idx)}
              aria-label={`Số thứ ${idx + 1}`}
              className={`w-full h-[50px] sm:h-[56px] text-center font-display text-[22px] sm:text-[26px] font-bold tabular-nums rounded-xl transition-[border-color,background-color,box-shadow,color] duration-150 motion-reduce:transition-none outline-none select-none ${isError
                ? "border-2 border-red-500 bg-red-50 text-red-700 focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                : isFilled
                  ? "border border-[#0E4DA4] bg-[#E7EFFB] text-[#0B1A33] focus:border-[#0E4DA4] focus:ring-2 focus:ring-[#0E4DA4]/25"
                  : "border border-[#C5D2E6] bg-white text-[#0B1A33] hover:border-[#9FB4D1] focus:border-[#0E4DA4] focus:ring-2 focus:ring-[#0E4DA4]/25"
                } disabled:opacity-50 disabled:cursor-not-allowed`}
            />
          </motion.div>
        );
      })}
    </div>
  );
};
