import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  LockKeyhole,
  LogOut,
  RotateCw,
} from "lucide-react";
import { AuthLayout } from "@/layouts/AuthLayout";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/registration/PasswordField";
import { useAuth } from "@/contexts/AuthContext";
import { authService } from "@/services/auth.service";
import { ApiClientError } from "@/lib/api/api-error";
import { hasPasswordLetterAndDigit, hasValidPasswordLength, validateChangePassword } from "@/validations/auth.validation";
import { buildLoginUrl, getDefaultHomeByRole } from "@/routes";

type ServerErrors = {
  currentPassword?: string;
  newPassword?: string;
  form?: string;
};

export function ChangePasswordView() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<ServerErrors>({});
  const [isSuccess, setIsSuccess] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fieldErrors = validateChangePassword(currentPassword, newPassword, confirmPassword);
  const isMandatory = Boolean(user?.mustChangePassword);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading || isSuccess) return;

    setSubmitted(true);
    setServerErrors({});
    if (Object.values(fieldErrors).some(Boolean)) return;

    setIsLoading(true);
    try {
      await authService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setIsSuccess(true);
      const email = user?.email;
      redirectTimerRef.current = setTimeout(() => {
        redirectTimerRef.current = null;
        logout();
        void router.replace(buildLoginUrl({ email }));
      }, 1500);
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.status === 400 && err.message === "Current password is incorrect.") {
        setServerErrors({ currentPassword: "Mật khẩu hiện tại không đúng." });
      } else if (err instanceof ApiClientError && err.message === "New password must be different from current password.") {
        setServerErrors({ newPassword: "Mật khẩu mới phải khác mật khẩu hiện tại." });
      } else {
        setServerErrors({ form: "Không thể đổi mật khẩu. Vui lòng kiểm tra lại." });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Đổi mật khẩu | UTEChatBot HCMUTE"
      description="Cập nhật mật khẩu tài khoản UTEChatBot HCMUTE."
      hideBackToChatbot={isMandatory}
    >
      <div className="w-full max-w-[440px] mx-auto flex flex-col z-20 text-slate-900">
        <div className="text-left">
          <h2 className="text-2xl font-semibold leading-8 tracking-tight text-slate-900">
            {isMandatory ? "Đổi mật khẩu lần đầu" : "Đổi mật khẩu"}
          </h2>
          <p className="mt-1.5 text-sm leading-5 text-slate-500">
            {isMandatory
              ? "Vì lý do bảo mật, vui lòng thay đổi mật khẩu mặc định trước khi truy cập hệ thống."
              : "Thiết lập mật khẩu mới cho tài khoản của bạn."}
          </p>
        </div>

        {serverErrors.form && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-[7px] bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
            <div className="flex-1 leading-snug">{serverErrors.form}</div>
          </div>
        )}

        {isSuccess ? (
          <div className="mt-6 p-4 rounded-[7px] bg-emerald-50 border border-emerald-200 text-emerald-700 text-[13.5px] flex flex-col items-center text-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            <div>
              <p className="font-semibold">Đổi mật khẩu thành công!</p>
              <p className="text-xs text-emerald-600 mt-1">
                Đang chuyển hướng về trang đăng nhập để bạn đăng nhập lại bằng mật khẩu mới...
              </p>
            </div>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
            <PasswordField
              id="cp-current-password"
              label="Mật khẩu hiện tại"
              placeholder=" "
              value={currentPassword}
              error={submitted ? serverErrors.currentPassword || fieldErrors.currentPassword : null}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                setServerErrors({});
              }}
              required
              variant="default"
              autoComplete="current-password"
              disabled={isLoading}
            />

            <PasswordField
              id="cp-new-password"
              label="Mật khẩu mới"
              placeholder=" "
              value={newPassword}
              error={submitted ? serverErrors.newPassword || fieldErrors.newPassword : null}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setServerErrors({});
              }}
              required
              variant="default"
              autoComplete="new-password"
              disabled={isLoading}
            />

            <PasswordField
              id="cp-confirm-password"
              label="Xác nhận mật khẩu mới"
              placeholder=" "
              value={confirmPassword}
              error={submitted ? fieldErrors.confirmPassword : null}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setServerErrors({});
              }}
              required
              variant="default"
              autoComplete="new-password"
              disabled={isLoading}
            />

            <div className="p-2.5 rounded-[7px] bg-slate-50 border border-slate-200 text-[12px] text-slate-600 flex flex-col gap-1">
              <span className="font-semibold text-slate-700">Yêu cầu bảo mật:</span>
              <span className="flex items-center gap-1.5">
                <Check
                  className={`w-3.5 h-3.5 ${
                    hasValidPasswordLength(newPassword)
                      ? "text-emerald-600"
                      : "text-slate-400"
                  }`}
                />
                Ít nhất 6 ký tự, tối đa 72 byte UTF-8
              </span>
              <span className="flex items-center gap-1.5">
                <Check
                  className={`w-3.5 h-3.5 ${
                    hasPasswordLetterAndDigit(newPassword)
                      ? "text-emerald-600"
                      : "text-slate-400"
                  }`}
                />
                Chứa ít nhất 1 chữ cái và 1 chữ số
              </span>
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-[42px] mt-1 rounded-[7px] bg-[var(--chat-primary)] hover:bg-[var(--chat-primary-hover)] text-white font-medium text-[14px] flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              {isLoading ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" />
                  <span>Đang cập nhật...</span>
                </>
              ) : (
                <>
                  <LockKeyhole className="w-4 h-4" />
                  <span>Cập nhật mật khẩu</span>
                </>
              )}
            </Button>

            {isMandatory ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  void router.replace(buildLoginUrl());
                }}
                className="w-full h-[36px] rounded-[7px] bg-slate-50 hover:bg-slate-100 text-slate-600 text-[13px] flex items-center justify-center gap-1.5 transition-all"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất tài khoản</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void router.push(getDefaultHomeByRole(user?.role))}
                className="w-full h-[36px] rounded-[7px] bg-slate-50 hover:bg-slate-100 text-slate-600 text-[13px] flex items-center justify-center gap-1.5 transition-all"
              >
                <span>Quay lại</span>
              </button>
            )}
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
