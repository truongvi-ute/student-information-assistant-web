import React from "react";
import Link from "next/link";
import { ArrowRight, Check, Mail, User } from "@/components/icons/hugeicons";

import { Button } from "@/components/ui/button";
import { useRegister, type RegisterSuccessData } from "@/hooks/useRegister";
import { ROUTES } from "@/routes";

import { FormField } from "./FormField";
import { PasswordField } from "./PasswordField";

const PRIMARY_LINK_CLASS =
  "text-[var(--chat-primary)] hover:text-[var(--chat-primary-hover)] hover:underline transition-colors";

export interface RegistrationCardProps {
  onSubmitSuccess?: (data?: RegisterSuccessData) => void;
  onSwitchToLogin?: () => void;
}

export const RegistrationCard: React.FC<RegistrationCardProps> = ({
  onSubmitSuccess,
  onSwitchToLogin,
}) => {
  const {
    fullName,
    fieldErrors,
    setFullName,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    consent,
    setConsent,
    isLoading,
    waiting,
    errorMessage,
    canResume,
    handleRegister,
  } = useRegister({ onSubmitSuccess });

  return (
    <div className="w-full max-w-[600px] flex flex-col z-20 text-slate-900">
      {/* Title */}
      <div className="text-left">
        <h2 className="font-display text-2xl font-bold leading-8 tracking-[-0.02em] text-[var(--ink-950)]">
          Tạo tài khoản
        </h2>

        <p className="mt-1.5 text-sm leading-5 text-[var(--ink-600)]">
          Tạo tài khoản UTEChatBot để tra cứu và kết nối với cố vấn học tập.
        </p>
      </div>

      <form
        onSubmit={handleRegister}
        noValidate
        className="mt-6 flex flex-col flex-1"
      >
        {/* Fields */}
        <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
          <FormField
            id="fullName"
            label="Họ và tên"
            value={fullName}
            error={fieldErrors?.fullName}
            onChange={(event) => setFullName(event.target.value)}
            icon={User}
            required
            autoComplete="name"
            disabled={isLoading}
          />

          <FormField
            id="email"
            label="Email"
            type="email"
            value={email}
            error={fieldErrors?.email}
            onChange={(event) => setEmail(event.target.value)}
            icon={Mail}
            required
            autoComplete="email"
            disabled={isLoading}
          />

          <PasswordField
            id="password"
            label="Mật khẩu"
            placeholder="Từ 6 ký tự, gồm chữ và số"
            value={password}
            error={fieldErrors?.password}
            onChange={(event) => setPassword(event.target.value)}
            required
            autoComplete="new-password"
            disabled={isLoading}
          />

          <PasswordField
            id="confirmPassword"
            label="Xác nhận mật khẩu"
            placeholder="Nhập lại mật khẩu"
            value={confirmPassword}
            error={fieldErrors?.confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
            autoComplete="new-password"
            disabled={isLoading}
          />
        </div>

        {/* Đồng ý điều khoản sử dụng */}
        <div className="mt-4 flex items-start gap-2.5">
          <div className="relative mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center">
            <input
              id="registration-consent"
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              disabled={isLoading}
              aria-labelledby="registration-consent-label"
              aria-invalid={fieldErrors?.consent ? true : undefined}
              aria-describedby={fieldErrors?.consent ? "registration-consent-error" : undefined}
              className="peer h-full w-full cursor-pointer appearance-none rounded border border-slate-300 bg-slate-50 transition-colors hover:border-slate-400 checked:border-[var(--chat-primary)] checked:bg-[var(--chat-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-primary)]/40 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <Check
              className="pointer-events-none absolute h-3.5 w-3.5 stroke-[3] text-white opacity-0 transition-opacity peer-checked:opacity-100"
              aria-hidden="true"
            />
          </div>

          <span
            id="registration-consent-label"
            className="text-[12.5px] leading-snug text-slate-600 select-none"
          >
            <label
              htmlFor="registration-consent"
              className={isLoading ? "cursor-not-allowed opacity-60" : "cursor-pointer"}
            >
              Tôi đồng ý với
            </label>{" "}
            <Link href={ROUTES.PUBLIC.TERMS} className={`${PRIMARY_LINK_CLASS} font-medium`}>
              Điều khoản sử dụng
            </Link>{" "}
            <label
              htmlFor="registration-consent"
              className={isLoading ? "cursor-not-allowed opacity-60" : "cursor-pointer"}
            >
              và
            </label>{" "}
            <Link href={ROUTES.PUBLIC.PRIVACY} className={`${PRIMARY_LINK_CLASS} font-medium`}>
              Chính sách bảo mật
            </Link>{" "}
            <label
              htmlFor="registration-consent"
              className={isLoading ? "cursor-not-allowed opacity-60" : "cursor-pointer"}
            >
              của UTEChatBot
            </label>
          </span>
        </div>

        {fieldErrors?.consent && (
          <p id="registration-consent-error" role="alert" className="mt-1.5 text-[13px] text-red-700">
            {fieldErrors.consent}
          </p>
        )}

        {/* Submit */}
        <Button
          type="submit"
          disabled={isLoading || waiting}
          className="mt-3.5 bg-[var(--chat-primary)] hover:bg-[var(--chat-primary-hover)] w-full h-12 rounded-xl text-white font-semibold text-[15px] flex items-center justify-center gap-2 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-primary)] focus-visible:ring-offset-2 disabled:opacity-70 disabled:cursor-not-allowed shadow-[0_2px_6px_rgba(14,77,164,0.22)]"
        >
          <span>{isLoading ? "Đang xử lý..." : "Đăng ký tài khoản"}</span>

          {!isLoading && (
            <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          )}
        </Button>

        {canResume && onSubmitSuccess && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onSubmitSuccess({ email: email.trim().toLowerCase() })}
            className={PRIMARY_LINK_CLASS + " mt-3 text-sm font-semibold cursor-pointer"}
          >
            Tiếp tục nhập mã OTP
          </button>
        )}

        {errorMessage && (
          <p
            role={waiting ? "timer" : "alert"}
            className="mt-2.5 p-2 rounded-[7px] text-[13px] bg-red-50 border border-red-200 text-red-700"
          >
            {errorMessage}
          </p>
        )}

        {/* Footer: Already have an account */}
        <div className="mt-2.5 text-center text-[13px] text-slate-600">
          <span>Đã có tài khoản? </span>
          {onSwitchToLogin ? (
            <button
              type="button"
              onClick={onSwitchToLogin}
              className={`${PRIMARY_LINK_CLASS} font-semibold cursor-pointer`}
            >
              Đăng nhập ngay
            </button>
          ) : (
            <Link
              href={ROUTES.AUTH.LOGIN}
              className={`${PRIMARY_LINK_CLASS} font-semibold`}
            >
              Đăng nhập ngay
            </Link>
          )}
        </div>
      </form>
    </div>
  );
};
