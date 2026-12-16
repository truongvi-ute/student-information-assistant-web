import { apiClient, refreshAccessToken } from "@/lib/api/api-client";
import { authStorage } from "@/utils/auth-storage";

import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegistrationOtpResponse,
  VerifyRegistrationRequest,
  UserProfile,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  VerifyForgotPasswordOtpRequest,
  ForgotPasswordOtpVerificationResponse,
  ResetPasswordRequest,
  ChangePasswordRequest,
  MessageResponse,
} from "@/types/auth";

export const authService = {
  /**
   * Đăng nhập người dùng
   */
  async login(data: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post<LoginResponse>(
      "/auth/login",
      {
        email: data.email.trim(),
        password: data.password,
      }
    );

    const token = response.accessToken || response.token;
    const mustChangePassword = Boolean(response.mustChangePassword);

    if (token) {
      authStorage.clearAuth();
      authStorage.setToken(token);

      if (response.user) {
        authStorage.setUser({
          ...response.user,
          role: response.user.role || response.role,
          mustChangePassword:
            response.user.mustChangePassword ?? mustChangePassword,
        });
      } else {
        try {
          const profile = await this.getProfile();
          if (mustChangePassword && !profile.mustChangePassword) {
            authStorage.setUser({ ...profile, mustChangePassword: true });
          }
        } catch {
          authStorage.setUser({
            id: authStorage.getAccountId() || "",
            email: data.email.trim(),
            fullName: data.email.trim().split("@")[0] || "",
            role: response.role,
            mustChangePassword,
          });
        }
      }
    }

    if (data.rememberMe) {
      authStorage.setRememberedEmail(data.email);
    } else {
      authStorage.clearRememberedEmail();
    }

    return response;
  },

  /**
   * Làm mới Access Token bằng HttpOnly Cookie refresh_token
   */
  async refresh(): Promise<string | null> {
    return refreshAccessToken();
  },


  /**
   * Bắt đầu đăng ký và gửi OTP
   */
  async register(
    data: RegisterRequest
  ): Promise<RegistrationOtpResponse> {
    return apiClient.post<RegistrationOtpResponse>(
      "/auth/register",
      data
    );
  },

  /**
   * Xác thực OTP đăng ký
   */
  async verifyRegistration(
    data: VerifyRegistrationRequest
  ): Promise<void> {
    await apiClient.post<void>(
      "/auth/register/verify-otp",
      {
        registrationId: data.registrationId,
        email: data.email.trim().toLowerCase(),
        otp: data.otp.trim(),
      }
    );
  },

  /**
   * Gửi lại mã OTP đăng ký
   */
  async resendRegistrationOtp(
    email: string,
    registrationId: string
  ): Promise<RegistrationOtpResponse> {
    return apiClient.post<RegistrationOtpResponse>(
      "/auth/register/resend-otp",
      {
        registrationId,
        email: email.trim().toLowerCase(),
      }
    );
  },

  /**
   * Đăng xuất: thu hồi refresh token family trên Backend và xóa phiên local
   */
  async logout(): Promise<void> {
    try {
      await apiClient.post<void>("/auth/logout", undefined, {
        skipAuthRefresh: true,
      });
    } catch {
      // Bỏ qua lỗi mạng khi logout để luôn đảm bảo xóa sạch state ở client
    } finally {
      authStorage.clearAuth();
    }
  },

  async getProfile(): Promise<UserProfile> {
    const response = await apiClient.get<{
      accountId: string;
      fullName: string;
      email: string;
      role?: string;
      mustChangePassword?: boolean;
    }>("/users/me");

    const existingUser = authStorage.getUser();
    const profile: UserProfile = {
      id: response.accountId,
      email: response.email,
      fullName: response.fullName,
      role: response.role,
      mustChangePassword:
        response.mustChangePassword ?? existingUser?.mustChangePassword ?? false,
    };

    authStorage.setUser(profile);

    return profile;
  },

  /**
   * Bước 1: Gửi yêu cầu OTP quên mật khẩu về email sinh viên
   */
  async forgotPassword(
    data: ForgotPasswordRequest
  ): Promise<ForgotPasswordResponse> {
    return apiClient.post<ForgotPasswordResponse>(
      "/auth/forgot-password",
      {
        email: data.email.trim().toLowerCase(),
      }
    );
  },

  /**
   * Gửi lại mã OTP quên mật khẩu
   */
  async resendForgotPasswordOtp(
    email: string
  ): Promise<ForgotPasswordResponse> {
    return apiClient.post<ForgotPasswordResponse>(
      "/auth/forgot-password/resend-otp",
      {
        email: email.trim().toLowerCase(),
      }
    );
  },

  /**
   * Bước 2: Xác thực mã OTP 6 số để nhận resetToken
   */
  async verifyForgotPasswordOtp(
    data: VerifyForgotPasswordOtpRequest
  ): Promise<ForgotPasswordOtpVerificationResponse> {
    return apiClient.post<ForgotPasswordOtpVerificationResponse>(
      "/auth/forgot-password/verify-otp",
      {
        email: data.email.trim().toLowerCase(),
        otp: data.otp.trim(),
      }
    );
  },

  /**
   * Bước 3: Đặt lại mật khẩu mới cùng với resetToken
   */
  async resetPassword(
    data: ResetPasswordRequest
  ): Promise<MessageResponse> {
    return apiClient.post<MessageResponse>(
      "/auth/reset-password",
      {
        resetToken: data.resetToken.trim(),
        newPassword: data.newPassword,
        confirmPassword: data.confirmPassword,
      }
    );
  },

  /**
   * Đổi mật khẩu khi đã đăng nhập (dùng cho cả đổi mật khẩu lần đầu của Admin/Advisor)
   */
  async changePassword(
    data: ChangePasswordRequest
  ): Promise<MessageResponse> {
    return apiClient.post<MessageResponse>(
      "/auth/change-password",
      {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
        confirmPassword: data.confirmPassword,
      }
    );
  },

};