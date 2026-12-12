// Biểu thức chính quy kiểm tra định dạng email tiêu chuẩn
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Kiểm tra định dạng email hợp lệ
export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function hasValidPasswordLength(password: string): boolean {
  return password.length >= 6 && password.length <= 72 && new TextEncoder().encode(password).length <= 72;
}

export function hasPasswordLetterAndDigit(password: string): boolean {
  const characters = password.split("");
  return characters.some((char) => /\p{L}/u.test(char)) && characters.some((char) => /\p{Nd}/u.test(char));
}

// Kiểm tra chính sách mật khẩu khớp với Backend PasswordPolicy.java
export function validatePasswordPolicy(password: string): string | null {
  if (!password || !password.trim()) {
    return "Vui lòng nhập mật khẩu.";
  }

  if (!hasValidPasswordLength(password)) {
    return password.length < 6
      ? "Mật khẩu phải có ít nhất 6 ký tự."
      : "Mật khẩu vượt quá 72 byte UTF-8. Vui lòng rút ngắn mật khẩu.";
  }

  if (!hasPasswordLetterAndDigit(password)) {
    return "Mật khẩu phải chứa ít nhất 1 chữ cái và 1 chữ số.";
  }

  return null;
}

// Kiểm tra tính hợp lệ dữ liệu đăng nhập
export function validateLoginForm(email: string, password: string): string | null {
  const trimmed = email.trim();

  if (!trimmed) {
    return "Vui lòng nhập địa chỉ Email tài khoản.";
  }

  if (!isValidEmail(trimmed)) {
    return "Địa chỉ email không đúng định dạng.";
  }

  if (!password) {
    return "Vui lòng nhập mật khẩu.";
  }

  if (password.length < 6) {
    return "Mật khẩu phải có ít nhất 6 ký tự.";
  }

  return null;
}

// Kiểm tra tính hợp lệ dữ liệu đăng ký tài khoản
export function validateRegisterForm(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string,
  consent: boolean
): string | null {
  if (!consent) {
    return "Vui lòng đồng ý với Điều khoản sử dụng và Chính sách bảo mật.";
  }

  if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
    return "Vui lòng nhập đầy đủ thông tin bắt buộc.";
  }

  if (!isValidEmail(email)) {
    return "Địa chỉ email không đúng định dạng.";
  }

  const passwordError = validatePasswordPolicy(password);
  if (passwordError) {
    return passwordError;
  }

  if (password !== confirmPassword) {
    return "Mật khẩu xác nhận không khớp.";
  }

  return null;
}

// Kiểm tra mã OTP gồm 6 chữ số
export function validateOtp(otp: string): string | null {
  const trimmed = otp.trim();
  if (!trimmed || trimmed.length !== 6 || !/^\d{6}$/.test(trimmed)) {
    return "Vui lòng nhập đầy đủ 6 chữ số mã OTP.";
  }
  return null;
}

// Kiểm tra dữ liệu đặt lại mật khẩu mới (khớp Backend PasswordPolicy)
export function validateResetPassword(
  newPassword: string,
  confirmPassword: string
): string | null {
  const passwordError = validatePasswordPolicy(newPassword);
  if (passwordError) {
    return passwordError;
  }

  if (newPassword !== confirmPassword) {
    return "Mật khẩu xác nhận không trùng khớp.";
  }

  return null;
}
