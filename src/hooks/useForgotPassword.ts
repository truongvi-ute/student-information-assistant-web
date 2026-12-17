"use client";

import { useState } from "react";
import { formatSeconds } from "./otp-session";
import { useOtpTimer } from "./useOtpTimer";
import { authService } from "@/services/auth.service";
import { ApiClientError } from "@/lib/api/api-error";
import { validateAuthEmail, validateResetPassword } from "@/validations/auth.validation";
import type { ForgotPasswordStep } from "@/types/auth";

export interface UseForgotPasswordReturn {
  step: ForgotPasswordStep;
  setStep: (step: ForgotPasswordStep) => void;
  email: string;
  setEmail: (email: string) => void;
  isLoading: boolean;
  isResending: boolean;
  error: string | null;
  setError: (error: string | null) => void;
  successMessage: string | null;
  cooldown: number;
  lock: number;
  formatCooldown: () => string;
  requestOtp: (email: string) => Promise<boolean>;
  verifyOtp: (otp: string) => Promise<boolean>;
  resetPassword: (newPassword: string, confirmPassword: string) => Promise<boolean>;
  resendOtp: () => Promise<boolean>;
  goBack: () => void;
}

export function useForgotPassword(initialEmail: string = ""): UseForgotPasswordReturn {
  const { session, updateSession, applyWait, cooldown, lock } = useOtpTimer("forgot-password");
  const [step, setStep] = useState<ForgotPasswordStep>(session ? "OTP" : "EMAIL");
  const [email, setEmail] = useState<string>(session?.email ?? initialEmail);
  const [resetToken, setResetToken] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isResending, setIsResending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const formatCooldown = () => formatSeconds(lock || cooldown);

  function recordDelivery(address: string, resendSeconds: number) {
    const now = Date.now();
    updateSession({
      email: address,
      otpExpiresAt: now + 180_000,
      resendAt: now + resendSeconds * 1000,
      lockUntil: 0,
    });
  }

  /**
   * Bước 1: Gửi yêu cầu nhận mã OTP qua Email
   */
  const requestOtp = async (inputEmail: string): Promise<boolean> => {
    if (isLoading || isResending) return false;

    const trimmedEmail = inputEmail.trim().toLowerCase();

    const emailError = validateAuthEmail(trimmedEmail);
    if (emailError) {
      setError(emailError);
      return false;
    }

    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      if (session?.email !== trimmedEmail || (!lock && !cooldown)) {
        const response = await authService.forgotPassword({ email: trimmedEmail });
        recordDelivery(trimmedEmail, response.resendAvailableInSeconds);
      }
      setEmail(trimmedEmail);
      setStep("OTP");
      return true;
    } catch (err: unknown) {
      if (applyWait(err, trimmedEmail)) {
        setEmail(trimmedEmail);
        setStep("OTP");
        return true;
      }
      setError("Chưa thể xử lý yêu cầu. Vui lòng thử lại sau.");
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Gửi lại mã OTP (dùng khi đang ở Bước 2)
   */
  const resendOtp = async (): Promise<boolean> => {
    if (lock || cooldown || !email || isLoading || isResending) return false;

    setIsResending(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const response = await authService.resendForgotPasswordOtp(email);
      recordDelivery(email, response.resendAvailableInSeconds);
      setSuccessMessage("Đã tiếp nhận yêu cầu gửi lại mã.");
      return true;
    } catch (err: unknown) {
      if (!applyWait(err, email)) setError("Chưa thể gửi lại mã. Vui lòng thử lại sau.");
      return false;
    } finally {
      setIsResending(false);
    }
  };

  /**
   * Bước 2: Xác thực mã OTP 6 số để lấy resetToken
   */
  const verifyOtp = async (otpInput: string): Promise<boolean> => {
    if (lock || isLoading || isResending) return false;

    const cleanOtp = otpInput.trim();

    if (!cleanOtp || cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      setError("Mã OTP phải bao gồm đúng 6 chữ số.");
      return false;
    }

    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const response = await authService.verifyForgotPasswordOtp({
        email,
        otp: cleanOtp,
      });
      updateSession(null);
      setResetToken(response.resetToken);
      setStep("RESET");
      return true;
    } catch (err: unknown) {
      if (!applyWait(err, email)) {
        setError(err instanceof ApiClientError && err.status === 400
          ? "Mã OTP không đúng hoặc đã hết hạn."
          : "Chưa thể xác thực mã. Vui lòng thử lại sau.");
      }
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  function restartRecovery() {
    setResetToken("");
    setStep("EMAIL");
    setError("Phiên xác thực đã hết hạn. Vui lòng nhập lại email để nhận mã mới.");
  }

  /**
   * Bước 3: Đặt lại mật khẩu mới cùng với resetToken
   */
  const resetPassword = async (
    newPassword: string,
    confirmPassword: string
  ): Promise<boolean> => {
    if (isLoading || isResending) return false;

    const validationError = validateResetPassword(newPassword, confirmPassword);
    if (validationError) {
      setError(validationError);
      return false;
    }

    if (!resetToken) {
      restartRecovery();
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      await authService.resetPassword({
        resetToken,
        newPassword,
        confirmPassword,
      });
      setStep("SUCCESS");
      return true;
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.error?.code === "RESET_TOKEN_INVALID_OR_EXPIRED") {
        restartRecovery();
      } else if (err instanceof ApiClientError && err.error?.code === "PASSWORD_UNCHANGED") {
        setError("Mật khẩu mới phải khác mật khẩu hiện tại.");
      } else if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Đổi mật khẩu thất bại. Vui lòng thử lại.");
      }
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Quay lại bước trước đó
   */
  const goBack = (): void => {
    setError(null);
    setSuccessMessage(null);
    if (step === "OTP") {
      setStep("EMAIL");
    } else if (step === "RESET") {
      setResetToken("");
      setStep("OTP");
    }
  };

  return {
    step,
    setStep,
    email,
    setEmail,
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
  };
}
