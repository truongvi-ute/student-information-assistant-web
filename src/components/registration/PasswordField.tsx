import { Input } from "@/components/ui/input";
import React, { useState } from "react";
import { LockKeyhole, Eye, EyeOff } from "@/components/icons/hugeicons";

interface PasswordFieldProps {
  id: string;
  label: string;
  placeholder?: string;
  value: string;
  error?: string | null;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  variant?: "default" | "glass";
}

export const PasswordField: React.FC<PasswordFieldProps> = ({
  id,
  label,
  placeholder,
  value,
  error,
  onChange,
  required = false,
  disabled = false,
  autoComplete = "new-password",
  variant = "default",
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const isGlass = variant === "glass";
  const showHint = autoComplete === "new-password" && !!placeholder && !error;

  return (
    <div className="w-full">
      <div
        className={`auth-floating-field relative flex items-center w-full h-[52px] rounded-xl transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none has-[:disabled]:bg-[#F6F8FC] has-[:disabled]:hover:border-[#C5D2E6] ${isGlass
          ? "border border-white/15 bg-white/[0.07] hover:border-white/25 focus-within:border-blue-400 focus-within:bg-white/[0.12] focus-within:ring-2 focus-within:ring-blue-400/25"
          : "border border-[#C5D2E6] bg-white hover:border-[#9FB4D1] focus-within:border-[#0E4DA4] focus-within:ring-2 focus-within:ring-[#0E4DA4]/15"
          }`}
      >
        <label
          htmlFor={id}
          className="auth-floating-label"
        >
          {label}
        </label>
        <div
          className={`pl-3 pr-2.5 flex items-center pointer-events-none ${isGlass ? "text-slate-300" : "text-[#64748b]"
            }`}
        >
          <LockKeyhole className="w-[18px] h-[18px] stroke-[1.8]" aria-hidden="true" />
        </div>
        <Input
          id={id}
          name={id}
          type={showPassword ? "text" : "password"}
          placeholder=" "
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? id + "-error" : showHint ? `${id}-hint` : undefined}
          className={`w-full h-full border-0 rounded-none shadow-none focus-visible:ring-0 focus-visible:border-transparent pr-10 bg-transparent text-sm outline-none disabled:opacity-60 disabled:cursor-not-allowed ${isGlass
            ? "text-white placeholder-slate-400 selection:bg-blue-500"
            : "text-[#0f172a] placeholder-[#94a3b8]"
            }`}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          disabled={disabled}
          className={`absolute right-3 p-1 transition-colors duration-150 rounded-sm disabled:opacity-50 disabled:cursor-not-allowed outline-none focus-visible:ring-1 focus-visible:ring-blue-400 cursor-pointer ${isGlass ? "text-slate-300 hover:text-white" : "text-[#64748b] hover:text-[#1e293b]"
            }`}
          aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        >
          {showPassword ? (
            <EyeOff className="w-[18px] h-[18px] stroke-[1.8]" aria-hidden="true" />
          ) : (
            <Eye className="w-[18px] h-[18px] stroke-[1.8]" aria-hidden="true" />
          )}
        </button>
      </div>
      {error && (
        <p id={id + "-error"} role="alert" className="mt-1.5 text-[13px] text-red-700">
          {error}
        </p>
      )}
      {showHint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-500">{placeholder}</p>
      )}
    </div>
  );
};
