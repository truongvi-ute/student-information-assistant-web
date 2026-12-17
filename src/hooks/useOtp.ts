import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/router";
import { authService } from "@/services/auth.service";
import { ApiClientError } from "@/lib/api/api-error";
import { buildLoginUrl } from "@/routes/paths";
import { validateOtp } from "@/validations/auth.validation";
import { formatSeconds, registrationNotice, registrationSession, rejectedRegistration } from "./otp-session";
import { useOtpTimer } from "./useOtpTimer";

export function useOtp() {
  const router = useRouter();
  const { session, updateSession, applyWait, cooldown, lock, expired, codeExpired } = useOtpTimer("register");
  const queryEmail = typeof router.query.email === "string" ? router.query.email.trim().toLowerCase() : "";
  const email = session?.email ?? "";
  const registrationId = session?.registrationId;
  const unavailable = !registrationId || expired || (!!queryEmail && queryEmail !== email);

  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (redirectTimer.current !== null) clearTimeout(redirectTimer.current);
  }, []);

  const notice = registrationNotice(session, codeExpired);

  function handleError(error: unknown, resending: boolean) {
    if (error instanceof ApiClientError && session) {
      if (error.status === 409) {
        updateSession(null);
        return;
      }
      if (applyWait(error, email)) return;
      const rejected = rejectedRegistration(error.details);
      if (rejected) {
        setOtp("");
        updateSession(registrationSession(email, rejected));
        return;
      }
      if (error.status === 400 && !resending) {
        setErrorMessage("Mã OTP không đúng hoặc đã hết hạn.");
        return;
      }
    }
    setErrorMessage(resending
      ? "Chưa xác nhận được lần gửi lại. Hãy kiểm tra hộp thư trước khi thử lại."
      : "Không thể xác thực lúc này. Vui lòng thử lại.");
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isResending || lock || unavailable || codeExpired || !registrationId) return;
    setErrorMessage("");
    setSuccessMessage("");
    const validationError = validateOtp(otp);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    try {
      setIsLoading(true);
      await authService.verifyRegistration({ email, otp, registrationId });
      updateSession(null);
      setSuccessMessage("Xác thực tài khoản thành công! Đang chuyển hướng...");
      redirectTimer.current = setTimeout(() => {
        void router.replace(buildLoginUrl({ email }));
      }, 1500);
    } catch (error) {
      handleError(error, false);
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown || lock || isResending || isLoading || unavailable || !registrationId) return;
    setErrorMessage("");
    setSuccessMessage("");
    setIsResending(true);
    try {
      const response = await authService.resendRegistrationOtp(email, registrationId);
      updateSession(registrationSession(email, response));
      setOtp("");
      if (response.deliveryStatus === "ACCEPTED") setSuccessMessage("Đã gửi mã OTP mới.");
    } catch (error) {
      handleError(error, true);
    } finally {
      setIsResending(false);
    }
  };

  return {
    email, otp, setOtp, isLoading, isResending, cooldown, lock, codeExpired,
    unavailable, notice, errorMessage, setErrorMessage, successMessage,
    formatSeconds, handleVerify, handleResend,
  };
}
