import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/router";
import { authService } from "@/services/auth.service";
import { ApiClientError } from "@/lib/api/api-error";
import { buildLoginUrl } from "@/routes/paths";
import { validateOtp } from "@/validations/auth.validation";

export interface UseOtpOptions {
  initialEmail?: string;
  initialCooldown?: number;
  onVerifySuccess?: () => void | Promise<void>;
  onResendOtp?: (email: string) => Promise<void> | void;
}

export function useOtp(options?: UseOtpOptions) {
  const router = useRouter();
  const queryEmail = typeof router.query.email === "string" ? router.query.email : "";
  const email = (options?.initialEmail || queryEmail).trim();

  const [otp, setOtp] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isResending, setIsResending] = useState<boolean>(false);
  const [cooldown, setCooldown] = useState<number>(options?.initialCooldown ?? 60);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [successMessage, setSuccessMessage] = useState<string>("");
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimer.current !== null) {
        clearTimeout(redirectTimer.current);
      }
    };
  }, []);

  // Đếm ngược thời gian gửi lại OTP
  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setTimeout(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearTimeout(timer);
  }, [cooldown]);

  const formatSeconds = useCallback((sec: number): string => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }, []);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isResending) return;

    setErrorMessage("");
    setSuccessMessage("");

    if (!email) {
      setErrorMessage("Không tìm thấy địa chỉ email cần xác thực. Vui lòng quay lại bước đăng ký.");
      return;
    }

    const validationError = validateOtp(otp);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    let redirectScheduled = false;

    try {
      setIsLoading(true);

      if (options?.onVerifySuccess) {
        await options.onVerifySuccess();
      } else {
        await authService.verifyRegistration({ email, otp });
        setSuccessMessage("Xác thực tài khoản thành công! Đang chuyển hướng...");

        redirectTimer.current = setTimeout(() => {
          redirectTimer.current = null;
          void router.push(buildLoginUrl({ email }));
        }, 1500);
        redirectScheduled = true;
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Mã xác thực không chính xác hoặc đã hết hạn.");
      }
    } finally {
      if (!redirectScheduled) {
        setIsLoading(false);
      }
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || isResending || isLoading) return;

    setErrorMessage("");
    setSuccessMessage("");

    if (!email) {
      setErrorMessage("Không tìm thấy địa chỉ email cần xác thực. Vui lòng quay lại bước đăng ký.");
      return;
    }

    setIsResending(true);

    try {
      if (options?.onResendOtp) {
        await options.onResendOtp(email);
        setCooldown(60);
        setSuccessMessage("Mã OTP mới đã được gửi lại vào email của bạn.");
      } else {
        const response = await authService.resendRegistrationOtp(email);
        const waitSec = response?.resendAvailableInSeconds || 60;
        setCooldown(waitSec);
        setSuccessMessage(response?.message || "Mã OTP mới đã được gửi lại vào email của bạn.");
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Không thể gửi lại mã OTP. Vui lòng thử lại sau.");
      }
    } finally {
      setIsResending(false);
    }
  };

  return {
    email,
    otp,
    setOtp,
    isLoading,
    isResending,
    cooldown,
    errorMessage,
    setErrorMessage,
    successMessage,
    formatSeconds,
    handleVerify,
    handleResend,
  };
}

