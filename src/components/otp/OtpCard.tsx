import { Button } from "@/components/ui/button";
import React from "react";
import Link from "next/link";
import { ROUTES } from "@/routes";
import {
  ShieldCheck,
  Mail,
  ArrowRight,
  ArrowLeft,
  Clock,
  RotateCw,
  AlertCircle,
  CheckCircle2,
  Edit2,
} from "@/components/icons/hugeicons";
import { OtpInput } from "./OtpInput";
import { useOtp } from "@/hooks/useOtp";

export interface OtpCardProps {
  onBackToRegister?: () => void;
}

export const OtpCard: React.FC<OtpCardProps> = ({
  onBackToRegister,
}) => {
  const {
    email,
    otp,
    setOtp,
    isLoading,
    isResending,
    cooldown,
    lock,
    codeExpired,
    unavailable,
    notice,
    errorMessage,
    setErrorMessage,
    successMessage,
    formatSeconds,
    handleVerify,
    handleResend,
  } = useOtp();

  if (unavailable) {
    return (
      <div className="w-full max-w-[440px] text-sm text-slate-700">
        {successMessage ? <p role="status">{successMessage}</p> : (
          <>
            <p role="alert">Lượt đăng ký đã hết hạn hoặc không còn hiệu lực.</p>
            <Link href={ROUTES.AUTH.REGISTER} className="mt-3 inline-block font-semibold text-[var(--chat-primary)]">
              Quay lại đăng ký
            </Link>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-[440px] flex flex-col z-20 text-slate-900">
      {/* Icon Badge */}
      <div className="flex justify-center mb-3">
        <div className="w-[54px] h-[54px] rounded-xl bg-[#E7EFFB] border border-[#BFD6F6] flex items-center justify-center text-[#0E4DA4] shadow-xs">
          <ShieldCheck className="w-7 h-7 stroke-[2.2]" aria-hidden="true" />
        </div>
      </div>

      {/* Title & Subtitle */}
      <div className="text-left">
        <h2 className="font-display text-2xl font-bold leading-8 tracking-[-0.02em] text-[var(--ink-950)]">
          Xác thực mã OTP
        </h2>
        <p className="mt-1.5 text-sm leading-5 text-[var(--ink-600)]">
          Nhập mã gồm 6 chữ số để xác thực email
        </p>

        {/* Email Pill Badge with Edit action */}
        <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#EEF3FA] border border-[#DCE4F0] text-[13px] text-[var(--ink-950)] font-medium max-w-full">
          <Mail className="w-3.5 h-3.5 text-[var(--chat-primary)] shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-all">{email}</span>
          {onBackToRegister ? (
            <button
              type="button"
              disabled={isLoading || isResending}
              onClick={onBackToRegister}
              className="text-[var(--chat-primary)] hover:underline shrink-0 flex items-center gap-1 text-[12px] font-semibold pl-1.5 border-l border-slate-200 ml-0.5 cursor-pointer outline-none"
              title="Đổi địa chỉ email"
            >
              <Edit2 className="w-3 h-3" aria-hidden="true" />
              <span>Đổi</span>
            </button>
          ) : (
            <Link
              href={ROUTES.AUTH.REGISTER}
              className="text-[var(--chat-primary)] hover:underline shrink-0 flex items-center gap-1 text-[12px] font-semibold pl-1.5 border-l border-slate-200 ml-0.5"
              title="Đổi địa chỉ email"
            >
              <Edit2 className="w-3 h-3" aria-hidden="true" />
              <span>Đổi</span>
            </Link>
          )}
        </div>
      </div>

      <form onSubmit={handleVerify} className="mt-6 flex flex-col flex-1">
        {/* 6-Digit OTP Input */}
        <div>
          <p className="block text-center text-[13px] font-medium text-slate-700 mb-3">
            Nhập mã bảo mật
          </p>
          <OtpInput
            value={otp}
            onChange={(val) => {
              setOtp(val);
              if (errorMessage) setErrorMessage("");
            }}
            disabled={isLoading || isResending || lock > 0 || codeExpired}
            isError={Boolean(errorMessage)}
          />
        </div>

        {/* Cooldown Timer & Resend Button */}
        <div className="mt-5 flex items-center justify-center text-[13.5px]">
          {lock > 0 ? (
            <span className="font-medium text-red-700 tabular-nums">Tạm khóa xác thực và gửi lại trong {formatSeconds(lock)}</span>
          ) : cooldown > 0 ? (
            <div className="flex items-center gap-1.5 text-slate-600">
              <Clock className="w-4 h-4 text-[var(--chat-primary)] stroke-[2]" aria-hidden="true" />
              <span>Gửi lại mã sau</span>
              <span className="font-semibold text-[var(--chat-primary)] tabular-nums">
                ({formatSeconds(cooldown)})
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-slate-600">
              <span>Chưa nhận được mã?</span>
              <button
                type="button"
                onClick={handleResend}
                disabled={isResending || isLoading || !email}
                className="font-semibold text-[var(--chat-primary)] hover:text-[var(--chat-primary-hover)] hover:underline cursor-pointer inline-flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed outline-none"
              >
                <RotateCw
                  className={`w-3.5 h-3.5 ${isResending ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>{isResending ? "Đang gửi lại..." : "Gửi lại mã OTP"}</span>
              </button>
            </div>
          )}
        </div>

        {notice && !lock && !errorMessage && (
          <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-[13px] text-amber-900">{notice}</p>
        )}
        {/* Alert Messages */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 p-3 rounded-[7px] bg-red-50 border border-red-200 text-red-700 text-[13px] leading-relaxed animate-in fade-in"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && !codeExpired && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 p-3 rounded-[7px] bg-emerald-50 border border-emerald-200 text-emerald-700 text-[13px] leading-relaxed animate-in fade-in"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Primary CTA */}
        <Button
          type="submit"
          disabled={isLoading || isResending || lock > 0 || codeExpired || otp.length < 6}
          className="mt-6 bg-[var(--chat-primary)] hover:bg-[var(--chat-primary-hover)] w-full h-12 rounded-xl text-white font-semibold text-[15px] flex items-center justify-center gap-2 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-primary)] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_2px_6px_rgba(14,77,164,0.22)]"
        >
          <span>{isLoading ? "Đang xác thực..." : "Xác nhận & Kích hoạt"}</span>
          {!isLoading && <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
        </Button>

        {/* Security Help Note */}
        <p className="mt-4 text-center text-[12px] text-slate-600 leading-normal px-2">
          Mã có hiệu lực tối đa <span className="text-slate-900 font-medium">3 phút</span>.
          Kiểm tra cả mục <span className="text-slate-900 font-medium">Thư rác</span> nếu
          chưa thấy email.
        </p>

        {/* Divider */}
        <div className="w-full border-t border-slate-200 my-4" />

        {/* Bottom Actions */}
        <div className="flex items-center justify-between text-[13px]">
          {onBackToRegister ? (
            <button
              type="button"
              disabled={isLoading || isResending}
              onClick={onBackToRegister}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-medium transition-colors cursor-pointer outline-none"
            >
              <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
              <span>Quay lại đăng ký</span>
            </button>
          ) : (
            <Link
              href={ROUTES.AUTH.REGISTER}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
              <span>Quay lại đăng ký</span>
            </Link>
          )}

          <Link
            href={ROUTES.AUTH.LOGIN}
            className="text-[var(--chat-primary)] hover:text-[var(--chat-primary-hover)] hover:underline font-semibold"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </form>
    </div>
  );
};
