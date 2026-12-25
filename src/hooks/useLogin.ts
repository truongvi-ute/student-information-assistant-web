import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/router";

import { useAuth } from "@/contexts/AuthContext";
import { ApiClientError } from "@/lib/api/api-error";
import { ROUTES, getDefaultHomeByRole } from "@/routes";
import { authService } from "@/services/auth.service";
import { authStorage } from "@/utils/auth-storage";
import { validateLoginForm } from "@/validations/auth.validation";

const emptySubscribe = () => () => {};
const getRememberedEmailSnapshot = () => authStorage.getRememberedEmail();
const getServerRememberedEmailSnapshot = () => "";

export interface UseLoginOptions {
  onLoginSuccess?: () => void;
}

export function useLogin(options?: UseLoginOptions) {
  const router = useRouter();
  const { login: completeLogin } = useAuth();
  const queryEmail = typeof router.query.email === "string" ? router.query.email : "";
  const [customEmail, setCustomEmail] = useState<string | null>(null);
  const rememberedEmail = useSyncExternalStore(
    emptySubscribe,
    getRememberedEmailSnapshot,
    getServerRememberedEmailSnapshot
  );

  const email = customEmail !== null ? customEmail : queryEmail || rememberedEmail;

  const setEmail = (val: string) => {
    setCustomEmail(val);
  };

  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const fieldErrors = validateLoginForm(email, password);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimer.current !== null) {
        clearTimeout(redirectTimer.current);
      }
    };
  }, []);

  const clearError = () => {
    if (errorMessage) setErrorMessage("");
    if (needsVerification) setNeedsVerification(false);
  };

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;

    setErrorMessage("");
    setSuccessMessage("");
    setNeedsVerification(false);

    setSubmitted(true);
    if (fieldErrors.email || fieldErrors.password) return;

    let redirectScheduled = false;

    try {
      setIsLoading(true);

      const response = await authService.login({
        email: email.trim(),
        password,
        rememberMe,
      });

      const token = response.accessToken || response.token;

      if (!token) {
        throw new Error(
          "Đăng nhập thành công nhưng không nhận được token."
        );
      }

      const resolvedRole =
        response.role ||
        response.user?.role ||
        authStorage.getUser()?.role;

      const redirectTarget = response.mustChangePassword
        ? ROUTES.AUTH.CHANGE_PASSWORD
        : typeof router.query.redirect === "string" && router.query.redirect
          ? router.query.redirect
          : getDefaultHomeByRole(resolvedRole);

      setSuccessMessage("Đăng nhập thành công! Đang chuyển hướng...");

      options?.onLoginSuccess?.();
      redirectTimer.current = setTimeout(() => {
        redirectTimer.current = null;

        try {
          // Service đã lưu token và user vào storage.
          // Context đồng bộ state và thông tin chuyển hướng.
          completeLogin(
            token,
            undefined,
            undefined,
            redirectTarget
          );
        } catch {
          setSuccessMessage("");
          setErrorMessage("Không thể hoàn tất đăng nhập. Vui lòng thử lại.");
          setIsLoading(false);
        }
      }, 1000);

      redirectScheduled = true;
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        const isUnverified =
          err.error?.code === "ACCOUNT_NOT_VERIFIED" ||
          err.error?.code === "EMAIL_NOT_VERIFIED" ||
          err.message.toLowerCase().includes("kích hoạt") ||
          err.message.toLowerCase().includes("xác thực") ||
          err.message.toLowerCase().includes("unverified");

        if (isUnverified) {
          setNeedsVerification(true);
          setErrorMessage("Vui lòng xác thực email trước khi đăng nhập.");
        } else if (err.status === 401) {
          setErrorMessage("Email hoặc mật khẩu không đúng. Vui lòng thử lại.");
        } else if (err.status === 403 && err.message === "Account is blocked.") {
          setErrorMessage("Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.");
        } else if (err.status === 429) {
          const seconds = err.details;
          setErrorMessage(typeof seconds === "number" && seconds > 0
            ? `Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ${seconds} giây.`
            : "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.");
        } else if (err.status === 0) {
          setErrorMessage("Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.");
        } else {
          setErrorMessage("Chưa thể đăng nhập. Vui lòng thử lại sau.");
        }
      } else {
        setErrorMessage("Không thể hoàn tất đăng nhập. Vui lòng thử lại.");
      }
    } finally {
      if (!redirectScheduled) {
        setIsLoading(false);
      }
    }
  };

  return {
    email,
    setEmail,
    password,
    setPassword,
    rememberMe,
    setRememberMe,
    isLoading,
    errorMessage,
    fieldErrors: submitted ? fieldErrors : null,
    clearError,
    successMessage,
    needsVerification,
    handleLogin,
  };
}
