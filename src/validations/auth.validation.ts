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
export function validateLoginForm(email: string, password: string) {
  return {
    email: !email.trim()
      ? "Vui lòng nhập email."
      : !isValidEmail(email) ? "Địa chỉ email không đúng định dạng." : null,
    password: !password
      ? "Vui lòng nhập mật khẩu."
      : password.length < 6 ? "Mật khẩu phải có ít nhất 6 ký tự." : null,
  };
}

export function validateChangePassword(currentPassword: string, newPassword: string, confirmPassword: string) {
  const policyError = newPassword.trim()
    ? validatePasswordPolicy(newPassword)
    : "Vui lòng nhập mật khẩu mới.";

  return {
    currentPassword: currentPassword ? null : "Vui lòng nhập mật khẩu hiện tại.",
    newPassword: policyError || (newPassword === currentPassword ? "Mật khẩu mới phải khác mật khẩu hiện tại." : null),
    confirmPassword: !confirmPassword
      ? "Vui lòng xác nhận mật khẩu mới."
      : newPassword !== confirmPassword ? "Mật khẩu xác nhận không trùng khớp." : null,
  };
}

export function validateFullName(value: string): string | null {
  if (!value.trim()) return "Vui lòng nhập họ và tên.";
  return value.trim().length > 150 ? "Họ và tên không được vượt quá 150 ký tự." : null;
}

export function validateAuthEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (!email) return "Vui lòng nhập email.";
  if (email.length > 255) return "Email không được vượt quá 255 ký tự.";
  return isValidEmail(email) ? null : "Địa chỉ email không đúng định dạng.";
}

// Kiểm tra tính hợp lệ dữ liệu đăng ký tài khoản
export function validateRegisterForm(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string,
  consent: boolean
) {
  return {
    fullName: validateFullName(fullName),
    email: validateAuthEmail(email),
    password: validatePasswordPolicy(password),
    confirmPassword: !confirmPassword
      ? "Vui lòng xác nhận mật khẩu."
      : password !== confirmPassword ? "Mật khẩu xác nhận không khớp." : null,
    consent: consent ? null : "Vui lòng đồng ý với Điều khoản sử dụng và Chính sách bảo mật.",
  };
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
