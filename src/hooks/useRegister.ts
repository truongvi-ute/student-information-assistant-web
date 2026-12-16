import { useState } from "react";
import { authService } from "@/services/auth.service";
import { ApiClientError } from "@/lib/api/api-error";
import { validateRegisterForm } from "@/validations/auth.validation";
import { registrationSession, rejectedRegistration, saveOtpSession } from "./otp-session";
import { useOtpTimer } from "./useOtpTimer";
import type { RegisterRequest } from "@/types/auth";

export interface RegisterSuccessData {
  email: string;
}

export interface UseRegisterOptions {
  onSubmitSuccess?: (data?: RegisterSuccessData) => void;
}

export function useRegister(options?: UseRegisterOptions) {
  const { session, updateSession, applyWait, expired, cooldown, lock } = useOtpTimer("register");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(session?.email ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [consent, setConsent] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [waitEmail, setWaitEmail] = useState("");
  const fieldErrors = validateRegisterForm(fullName, email, password, confirmPassword, consent);
  const normalizedEmail = email.trim().toLowerCase();
  const pending = !expired && session?.registrationId && session.email === normalizedEmail ? session : null;
  const waiting = waitEmail === normalizedEmail && (lock || cooldown) > 0;

  const handleRegister = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isLoading || waiting) return;

    setErrorMessage("");
    setSubmitted(true);
    setWaitEmail("");

    if (Object.values(fieldErrors).some(Boolean)) return;

    const payload: RegisterRequest = {
      registrationId: pending?.registrationId,
      fullName: fullName.trim(),
      email: normalizedEmail,
      password,
      majorId: null,
      educationSystemId: null,
      cohortId: null,
      academicContext: null,
    };

    try {
      setIsLoading(true);

      const response = await authService.register(payload);
      saveOtpSession("register", registrationSession(payload.email, response, Date.now(), pending));
      options?.onSubmitSuccess?.({ email: payload.email });
    } catch (error: unknown) {
      if (error instanceof ApiClientError) {
        const rejected = rejectedRegistration(error.details);
        if (rejected) {
          saveOtpSession("register", registrationSession(payload.email, rejected));
          options?.onSubmitSuccess?.({ email: payload.email });
        } else if (applyWait(error, payload.email)) {
          setWaitEmail(payload.email);
        } else if (error.error?.code === "REGISTRATION_UNAVAILABLE") {
          updateSession(null);
          setErrorMessage("Lượt đăng ký đã hết hạn hoặc đã thay đổi. Vui lòng đăng ký lại.");
        } else if (error.status === 409) {
          setErrorMessage("Email đã được sử dụng. Vui lòng đăng nhập hoặc chọn email khác.");
        } else {
          setErrorMessage("Không thể gửi yêu cầu đăng ký. Vui lòng thử lại sau.");
        }
      } else if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Đã xảy ra lỗi không xác định. Vui lòng thử lại sau.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return {
    fullName,
    fieldErrors: submitted ? fieldErrors : null,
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
    errorMessage: waiting
      ? (lock ? "Tạm khóa xác thực. Thử lại sau " : "Có thể yêu cầu mã mới sau ") + (lock || cooldown) + " giây."
      : errorMessage,
    setErrorMessage,
    canResume: !!pending,
    handleRegister,
  };
}
