import React, { useState } from "react";
import { useRouter } from "next/router";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { AuthLayout, type AuthProgressStep } from "@/layouts/AuthLayout";
import { LoginCard } from "@/components/login/LoginCard";
import { RegistrationCard } from "@/components/registration/RegistrationCard";
import { OtpCard } from "@/components/otp/OtpCard";
import type { RegisterSuccessData } from "@/hooks/useRegister";
import { ROUTES } from "@/routes";
import { authCardVariants, accessibleAuthCardVariants } from "@/animations/variants/auth";

export type AuthMode = "login" | "register";
export type AuthStep = "FORM" | "OTP";

interface AuthContainerProps {
  initialMode?: AuthMode;
}

export const AuthContainer: React.FC<AuthContainerProps> = ({
  initialMode = "login",
}) => {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  // Xác định chế độ hiển thị và bước từ URL
  const mode: AuthMode = router.pathname === ROUTES.AUTH.REGISTER
    ? "register"
    : router.pathname === ROUTES.AUTH.LOGIN
      ? "login"
      : initialMode;

  const isOtpStep = router.query.step === "otp" || router.query.step === "OTP";
  const step: AuthStep = isOtpStep ? "OTP" : "FORM";

  const [direction, setDirection] = useState<number>(initialMode === "login" ? 1 : -1);
  // Điều hướng chuyển đổi mượt mà giữa Đăng nhập và Đăng ký
  const handleSwitchToRegister = () => {
    setDirection(1);
    void router.push(ROUTES.AUTH.REGISTER);
  };

  const handleSwitchToLogin = () => {
    setDirection(-1);
    void router.push(ROUTES.AUTH.LOGIN);
  };

  const handleRegisterSuccess = (data?: RegisterSuccessData) => {
    router.push(
      {
        pathname: ROUTES.AUTH.REGISTER,
        query: { step: "otp", ...(data?.email ? { email: data.email } : {}) },
      },
      undefined,
      { shallow: true }
    );
  };

  const handleBackToRegisterForm = () => {
    setDirection(-1);
    router.push(ROUTES.AUTH.REGISTER, undefined, { shallow: true });
  };


  const cardVariants = shouldReduceMotion ? accessibleAuthCardVariants : authCardVariants;

  const pageTitle =
    step === "OTP"
      ? "Xác thực mã OTP | UTEChatBot HCMUTE"
      : mode === "login"
        ? "Đăng nhập tài khoản | UTEChatBot HCMUTE"
        : "Tạo tài khoản | UTEChatBot HCMUTE";

  const pageDesc =
    mode === "login"
      ? "Đăng nhập tài khoản UTEChatBot HCMUTE để truy cập nền tảng trợ lý học tập và kết nối cố vấn."
      : "Đăng ký tài khoản UTEChatBot HCMUTE dành cho sinh viên Trường ĐH Sư phạm Kỹ thuật TP.HCM.";

  const registrationSteps: AuthProgressStep[] | undefined =
    mode === "register"
      ? [
          {
            label: "Thông tin tài khoản",
            status: step === "OTP" ? "done" : "current",
          },
          {
            label: "Xác thực mã OTP",
            status: step === "OTP" ? "current" : "upcoming",
          },
          {
            label: "Sẵn sàng tra cứu",
            status: "upcoming",
          },
        ]
      : undefined;

  const headline =
    step === "OTP"
      ? "Xác nhận mã OTP để kích hoạt tài khoản."
      : mode === "login"
        ? "Tiếp tục tra cứu quy chế và hỏi đáp học vụ."
        : "Khởi tạo tài khoản sinh viên HCMUTE.";

  const subheadline =
    step === "OTP"
      ? "Xác thực địa chỉ email để hoàn tất đăng ký và lưu lịch sử tra cứu."
      : mode === "login"
        ? "Đăng nhập để lưu lại các cuộc hội thoại AI kèm trích dẫn gốc và nhắn tin cùng cố vấn học tập."
        : "Đăng ký chỉ với một bước xác thực email để sử dụng trợ lý học vụ và kết nối cố vấn chuyên trách.";

  return (
    <AuthLayout
      title={pageTitle}
      description={pageDesc}
      headline={headline}
      subheadline={subheadline}
      steps={registrationSteps}
      wide={mode === "register" && step !== "OTP"}
    >
      <div className="w-full flex justify-center overflow-visible">
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          {step === "OTP" ? (
            <motion.div
              key="otp-card"
              custom={direction}
              variants={cardVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="w-full flex justify-center"
            >
              <OtpCard
                onBackToRegister={handleBackToRegisterForm}
              />
            </motion.div>
          ) : mode === "login" ? (
            <motion.div
              key="login-card"
              custom={direction}
              variants={cardVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="w-full flex justify-center"
            >
              <LoginCard onSwitchToRegister={handleSwitchToRegister} />
            </motion.div>
          ) : (
            <motion.div
              key="register-card"
              custom={direction}
              variants={cardVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="w-full flex justify-center"
            >
              <RegistrationCard
                onSubmitSuccess={handleRegisterSuccess}
                onSwitchToLogin={handleSwitchToLogin}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AuthLayout>
  );
};
