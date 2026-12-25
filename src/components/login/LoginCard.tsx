import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Mail,
  ShieldAlert,
} from "@/components/icons/hugeicons";

import { FormField } from "@/components/registration/FormField";
import { PasswordField } from "@/components/registration/PasswordField";
import { Button } from "@/components/ui/button";
import { useLogin } from "@/hooks/useLogin";
import { ROUTES } from "@/routes";
import { buildVerifyOtpUrl } from "@/routes/paths";

const PRIMARY_LINK_CLASS =
  "text-[var(--chat-primary)] hover:text-[var(--chat-primary-hover)] hover:underline transition-colors";

export interface LoginCardProps {
  onLoginSuccess?: () => void;
  onSwitchToRegister?: () => void;
}

export const LoginCard: React.FC<LoginCardProps> = ({
  onLoginSuccess,
  onSwitchToRegister,
}) => {
  const {
    email,
    setEmail,
    password,
    setPassword,
    rememberMe,
    setRememberMe,
    isLoading,
    errorMessage,
    fieldErrors,
    clearError,
    successMessage,
    needsVerification,
    handleLogin,
  } = useLogin({ onLoginSuccess });

  return (
    <div className="w-full max-w-[440px] flex flex-col z-20 text-slate-900">
      {/* Title & Subtitle */}
      <div className="text-left">
        <h2 className="font-display text-2xl font-bold leading-8 tracking-[-0.02em] text-[var(--ink-950)]">
          Đăng nhập tài khoản
        </h2>
        <p className="mt-1.5 text-sm leading-5 text-[var(--ink-600)]">
          Chào mừng bạn quay lại UTEChatBot.
        </p>
      </div>

      <form
        onSubmit={handleLogin}
        noValidate
        className="mt-6 flex flex-col flex-1"
      >
        <div className="flex flex-col gap-4">
          <FormField
            id="login-email"
            label="Email tài khoản"
            type="email"
            value={email}
            error={fieldErrors?.email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearError();
            }}
            icon={Mail}
            required
            autoComplete="email"
            disabled={isLoading}
          />

          <PasswordField
            id="login-password"
            label="Mật khẩu"
            value={password}
            error={fieldErrors?.password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearError();
            }}
            required
            autoComplete="current-password"
            disabled={isLoading}
          />
        </div>

        {/* Options Row: Remember Email & Forgot Password */}
        <div className="mt-3 flex items-center justify-between text-[13px]">
          <label
            htmlFor="login-remember-email"
            className={`flex items-center gap-2 select-none ${
              isLoading ? "cursor-not-allowed opacity-60" : "cursor-pointer"
            }`}
          >
            <span className="relative flex h-[17px] w-[17px] shrink-0 items-center justify-center">
              <input
                id="login-remember-email"
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                disabled={isLoading}
                className="peer h-full w-full cursor-pointer appearance-none rounded border border-slate-300 bg-slate-50 transition-colors hover:border-slate-400 checked:border-[var(--chat-primary)] checked:bg-[var(--chat-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-primary)]/40 focus-visible:ring-offset-1 disabled:cursor-not-allowed"
              />
              <Check
                className="pointer-events-none absolute h-3 w-3 stroke-[3] text-white opacity-0 transition-opacity peer-checked:opacity-100"
                aria-hidden="true"
              />
            </span>
            <span className="font-normal text-slate-600">Ghi nhớ email</span>
          </label>

          <Link
            href={ROUTES.AUTH.FORGOT_PASSWORD}
            className={`${PRIMARY_LINK_CLASS} font-medium text-[13px]`}
          >
            Quên mật khẩu?
          </Link>
        </div>

        {/* Alert Messages */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex flex-col gap-2 p-3 rounded-[10px] bg-red-50 border border-red-200 text-red-700 text-[13px] leading-relaxed animate-in fade-in"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>

            {needsVerification && (
              <div className="mt-1 pt-2 border-t border-red-200 flex items-center justify-between">
                <span className="text-red-700 text-[12.5px] font-medium">
                  Tài khoản của bạn chưa được kích hoạt?
                </span>
                <Link
                  href={buildVerifyOtpUrl({ email: email.trim() })}
                  className="px-2.5 py-1 rounded-[6px] bg-red-600 hover:bg-red-500 text-white text-[12px] font-semibold transition-colors inline-flex items-center gap-1 shadow-xs"
                >
                  <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Xác thực OTP</span>
                </Link>
              </div>
            )}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 p-3 rounded-[10px] bg-emerald-50 border border-emerald-200 text-emerald-700 text-[13px] leading-relaxed animate-in fade-in"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Primary CTA Submit Button */}
        <Button
          type="submit"
          disabled={isLoading}
          className="mt-[22px] bg-[var(--chat-primary)] hover:bg-[var(--chat-primary-hover)] w-full h-12 rounded-xl text-white font-semibold text-[15px] flex items-center justify-center gap-2 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-primary)] focus-visible:ring-offset-2 disabled:opacity-70 disabled:cursor-not-allowed shadow-[0_2px_6px_rgba(14,77,164,0.24)]"
        >
          <span>{isLoading ? "Đang đăng nhập..." : "Đăng nhập"}</span>
          {!isLoading && <ArrowRight className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />}
        </Button>

        {/* Footer: Don't have an account */}
        <div className="mt-5 text-center text-[13px] text-slate-600">
          <span>Chưa có tài khoản? </span>
          {onSwitchToRegister ? (
            <button
              type="button"
              onClick={onSwitchToRegister}
              className={`${PRIMARY_LINK_CLASS} font-semibold cursor-pointer`}
            >
              Đăng ký ngay
            </button>
          ) : (
            <Link
              href={ROUTES.AUTH.REGISTER}
              className={`${PRIMARY_LINK_CLASS} font-semibold`}
            >
              Đăng ký ngay
            </Link>
          )}
        </div>
      </form>
    </div>
  );
};

