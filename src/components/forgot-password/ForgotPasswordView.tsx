import { AuthLayout } from "@/layouts/AuthLayout";
import { ForgotPasswordCard } from "./ForgotPasswordCard";

export function ForgotPasswordView() {
  return (
    <AuthLayout
      title="Khôi phục mật khẩu | UTEChatBot HCMUTE"
      description="Đặt lại mật khẩu tài khoản UTEChatBot HCMUTE qua mã xác thực OTP."
      headline="Khôi phục quyền truy cập tài khoản."
      subheadline="Xác nhận email sinh viên và mã OTP để thiết lập mật khẩu mới an toàn."
    >
      <div className="w-full flex justify-center overflow-visible">
        <ForgotPasswordCard />
      </div>
    </AuthLayout>
  );
}

// Bí danh tương thích
export { ForgotPasswordView as ForgotPasswordPage };
