import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  ArrowRight,
  ArrowLeft,
  RotateCw,
  AlertCircle,
  CheckCircle2,
  LockKeyhole,
  Check,
  ShieldCheck,
} from "@/components/icons/hugeicons";

import { Button } from "@/components/ui/button";
import { OtpInput } from "@/components/otp/OtpInput";
import { FormField } from "@/components/registration/FormField";
import { PasswordField } from "@/components/registration/PasswordField";
import { useForgotPassword } from "@/hooks/useForgotPassword";
import { hasPasswordLetterAndDigit, hasValidPasswordLength, validateAuthEmail } from "@/validations/auth.validation";
import { ROUTES } from "@/routes";
import { buildLoginUrl } from "@/routes/paths";

export const ForgotPasswordCard: React.FC = () => {
  const router = useRouter();
  const {
    step,
    email,
    isLoading,
    isResending,
    error,
    setError,
    successMessage,
    cooldown,
    lock,
    formatCooldown,
    requestOtp,
    resendOtp,
    verifyOtp,
    resetPassword,
    goBack,
  } = useForgotPassword();

  // Local state cho các input form
  const [inputEmail, setInputEmail] = useState(email);
  const emailError = step === "EMAIL" && error ? validateAuthEmail(inputEmail) : null;
  const [otpValue, setOtpValue] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Handler bước 1: Gửi OTP
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await requestOtp(inputEmail);
    if (ok) {
      setOtpValue("");
    }
  };

  // Handler bước 2: Xác thực OTP
  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyOtp(otpValue);
    if (ok) {
      setNewPassword("");
      setConfirmPassword("");
    }
  };

  // Handler bước 3: Đặt lại mật khẩu
  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await resetPassword(newPassword, confirmPassword);
  };

  // Tiêu đề & mô tả theo từng bước
  const getHeaderInfo = () => {
    switch (step) {
      case "EMAIL":
        return {
          title: "Quên mật khẩu?",
          subtitle: "Nhập email sinh viên HCMUTE để nhận mã xác thực OTP khôi phục tài khoản.",
        };
      case "OTP":
        return {
          title: "Xác thực mã OTP",
          subtitle: `Nếu ${email} đủ điều kiện, bạn sẽ nhận được mã OTP gồm 6 chữ số, có hiệu lực trong 3 phút.`,
        };
      case "RESET":
        return {
          title: "Đặt lại mật khẩu",
          subtitle: "Thiết lập mật khẩu mới cho tài khoản UTEChatBot HCMUTE.",
        };
      case "SUCCESS":
        return {
          title: "Thành công!",
          subtitle: "Mật khẩu tài khoản của bạn đã được cập nhật thành công.",
        };
    }
  };

  const header = getHeaderInfo();

  return (
    <div className="w-full max-w-[440px] flex flex-col z-20 text-slate-900">
      {/* Tiêu đề & phụ đề */}
      <div className="text-left">
        <h2 className="font-display text-2xl font-bold leading-8 tracking-[-0.02em] text-[#0B1A33]">
          {header.title}
        </h2>
        <p className="mt-1.5 break-words text-sm leading-5 text-[#4E617D]">
          {header.subtitle}
        </p>
      </div>

      {/* Thông báo lỗi */}
      {error && !emailError && (
        <div
          role="alert"
          className="mt-4 p-3 rounded-[7px] bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2.5 backdrop-blur-sm animate-fadeIn"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
          <div className="flex-1 leading-snug">{error}</div>
        </div>
      )}

      {/* Thông báo thành công */}
      {successMessage && step !== "SUCCESS" && (
        <div
          role="status"
          className="mt-4 p-3 rounded-[7px] bg-emerald-50 border border-emerald-200 text-emerald-700 text-[13px] flex items-start gap-2.5 backdrop-blur-sm"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" aria-hidden="true" />
          <div className="flex-1 leading-snug">{successMessage}</div>
        </div>
      )}

      {/* Content Form theo từng bước với hiệu ứng chuyển trang */}
      <div className="mt-6">
        <AnimatePresence mode="wait">
          {/* ================= BƯỚC 1: NHẬP EMAIL ================= */}
          {step === "EMAIL" && (
            <motion.form
              key="step-email"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={handleEmailSubmit}
              noValidate
              className="flex flex-col gap-4"
            >
              <FormField
                id="fp-email"
                label="Email sinh viên HCMUTE"
                type="email"
                value={inputEmail}
                error={emailError}
                onChange={(e) => {
                  setInputEmail(e.target.value);
                  if (error) setError(null);
                }}
                icon={Mail}
                required
                autoComplete="email"
                disabled={isLoading}
              />

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 mt-1 rounded-xl bg-[#0E4DA4] hover:bg-[#0A3C82] text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 transition-[background-color,box-shadow,opacity] duration-150 shadow-[0_2px_6px_rgba(14,77,164,0.22)] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <RotateCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Đang gửi mã...</span>
                  </>
                ) : (
                  <>
                    <span>Gửi mã xác nhận</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </Button>

              <div className="text-center mt-3">
                <Link
                  href={ROUTES.AUTH.LOGIN}
                  className="text-[13.5px] font-medium text-[#0E4DA4] hover:text-[#0A3C82] hover:underline transition-colors duration-150 inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Quay lại trang Đăng nhập</span>
                </Link>
              </div>
            </motion.form>
          )}

          {/* ================= BƯỚC 2: NHẬP OTP ================= */}
          {step === "OTP" && (
            <motion.form
              key="step-otp"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={handleOtpSubmit}
              className="flex flex-col gap-5"
            >
              <div className="flex flex-col items-center">
                <div className="w-full mb-2">
                  <p className="block text-center text-[13px] font-medium text-slate-700 mb-2">
                    Nhập mã 6 chữ số
                  </p>
                  <OtpInput
                    value={otpValue}
                    onChange={(val) => {
                      setOtpValue(val);
                      if (error) setError(null);
                    }}
                    disabled={isLoading || isResending || lock > 0}
                    isError={Boolean(error)}
                  />
                </div>

                <div className="mt-3 text-center">
                  {lock > 0 ? (
                    <span className="text-[13px] font-medium text-red-700 tabular-nums">
                      Tạm khóa xác thực và gửi lại trong {formatCooldown()}
                    </span>
                  ) : cooldown > 0 ? (
                    <span className="text-[13px] text-[#4E617D]">
                      Gửi lại mã sau <strong className="text-[#0E4DA4] font-semibold tabular-nums">{formatCooldown()}</strong>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => { if (await resendOtp()) setOtpValue(""); }}
                      disabled={isResending || isLoading}
                      className="text-[13px] text-[#0E4DA4] hover:text-[#0A3C82] transition-colors duration-150 font-semibold hover:underline flex items-center gap-1 mx-auto cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RotateCw className={`w-3 h-3 ${isResending ? "animate-spin" : ""}`} aria-hidden="true" />
                      <span>{isResending ? "Đang gửi lại..." : "Gửi lại mã OTP"}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <Button
                  type="submit"
                  disabled={isLoading || isResending || lock > 0 || otpValue.length !== 6}
                  className="w-full h-11 rounded-xl bg-[#0E4DA4] hover:bg-[#0A3C82] text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 transition-[background-color,box-shadow,opacity] duration-150 shadow-[0_2px_6px_rgba(14,77,164,0.22)] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <RotateCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Đang xác thực...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Xác thực OTP</span>
                    </>
                  )}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setOtpValue("");
                    goBack();
                  }}
                  disabled={isLoading || isResending}
                  className="w-full h-10 rounded-xl border border-[#DCE4F0] bg-[#EEF3FA] hover:bg-[#DCE4F0] text-[#3B4D66] hover:text-[#0B1A33] text-[13.5px] font-medium flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thay đổi email</span>
                </button>
              </div>
            </motion.form>
          )}

          {/* ================= BƯỚC 3: ĐẶT MẬT KHẨU MỚI ================= */}
          {step === "RESET" && (
            <motion.form
              key="step-reset"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={handleResetSubmit}
              noValidate
              className="flex flex-col gap-4"
            >
              <PasswordField
                id="fp-new-password"
                label="Mật khẩu mới"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (error) setError(null);
                }}
                required
                variant="default"
                autoComplete="new-password"
                disabled={isLoading}
              />

              <PasswordField
                id="fp-confirm-password"
                label="Xác nhận mật khẩu mới"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError(null);
                }}
                required
                variant="default"
                autoComplete="new-password"
                disabled={isLoading}
              />

              {/* Hướng dẫn chính sách mật khẩu */}
              <div className="p-2.5 rounded-[7px] bg-slate-50 border border-slate-200 text-[12px] text-slate-600 flex flex-col gap-1">
                <span className="font-semibold text-slate-700">Yêu cầu bảo mật:</span>
                <span className="flex items-center gap-1.5">
                  <Check
                    className={`w-3.5 h-3.5 ${
                      hasValidPasswordLength(newPassword) ? "text-emerald-600" : "text-slate-500"
                    }`}
                    aria-hidden="true"
                  />
                  Ít nhất 6 ký tự, tối đa 72 byte UTF-8
                </span>
                <span className="flex items-center gap-1.5">
                  <Check
                    className={`w-3.5 h-3.5 ${
                      hasPasswordLetterAndDigit(newPassword) ? "text-emerald-600" : "text-slate-500"
                    }`}
                    aria-hidden="true"
                  />
                  Chứa ít nhất 1 chữ cái và 1 chữ số
                </span>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 mt-1 rounded-xl bg-[#0E4DA4] hover:bg-[#0A3C82] text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 transition-[background-color,box-shadow,opacity] duration-150 shadow-[0_2px_6px_rgba(14,77,164,0.22)] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <RotateCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Đang cập nhật...</span>
                  </>
                ) : (
                  <>
                    <LockKeyhole className="w-4 h-4" aria-hidden="true" />
                    <span>Đổi mật khẩu</span>
                  </>
                )}
              </Button>
            </motion.form>
          )}

          {/* ================= BƯỚC 4: THÀNH CÔNG ================= */}
          {step === "SUCCESS" && (
            <motion.div
              key="step-success"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center text-center gap-4 py-4"
            >
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shadow-xs">
                <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
              </div>

              <p className="text-[14px] text-[#4E617D] max-w-[300px]">
                Bạn có thể đăng nhập ngay bây giờ bằng mật khẩu mới vừa thiết lập.
              </p>

              <Button
                type="button"
                onClick={() => router.push(buildLoginUrl({ email }))}
                className="w-full h-11 rounded-xl bg-[#0E4DA4] hover:bg-[#0A3C82] text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 transition-[background-color,box-shadow] duration-150 shadow-[0_2px_6px_rgba(14,77,164,0.22)]"
              >
                <span>Đăng nhập ngay</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
