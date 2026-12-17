import React from "react";
import { AuthLayout } from "@/layouts/AuthLayout";
import { OtpCard } from "./OtpCard";

export const OtpView: React.FC = () => {
  return (
    <AuthLayout
      title="Xác thực mã OTP | UTEChatBot HCMUTE"
      description="Nhập mã xác thực OTP gồm 6 chữ số để hoàn tất đăng ký tài khoản UTEChatBot HCMUTE."
      headline="Xác nhận mã OTP để kích hoạt tài khoản."
      subheadline="Xác thực địa chỉ email để hoàn tất đăng ký."
      steps={[
        { label: "Thông tin tài khoản", status: "done" },
        { label: "Xác thực mã OTP", status: "current" },
        { label: "Sẵn sàng tra cứu", status: "upcoming" },
      ]}
    >
      <OtpCard />
    </AuthLayout>
  );
};

// Bí danh tương thích
export { OtpView as OtpPage };
