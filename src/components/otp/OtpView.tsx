import React from "react";
import { AuthLayout } from "@/layouts/AuthLayout";
import { OtpCard } from "./OtpCard";

interface OtpViewProps {
  email?: string;
  cooldown?: number;
}

export const OtpView: React.FC<OtpViewProps> = ({ email, cooldown }) => {
  return (
    <AuthLayout
      title="Xác thực mã OTP | UTEChatBot HCMUTE"
      description="Nhập mã xác thực OTP gồm 6 chữ số để hoàn tất đăng ký tài khoản UTEChatBot HCMUTE."
      headline="Xác nhận mã OTP để kích hoạt tài khoản."
      subheadline="Nhập mã gồm 6 chữ số vừa được cấp để bảo vệ tài khoản sinh viên của bạn."
      steps={[
        { label: "Thông tin tài khoản", status: "done" },
        { label: "Xác thực mã OTP", status: "current" },
        { label: "Sẵn sàng tra cứu", status: "upcoming" },
      ]}
    >
      <OtpCard initialEmail={email} initialCooldown={cooldown ?? 0} />
    </AuthLayout>
  );
};

// Bí danh tương thích
export { OtpView as OtpPage };
