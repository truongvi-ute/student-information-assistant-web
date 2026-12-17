import type { RegistrationOtpResponse } from "@/types/auth";

type Purpose = "register" | "forgot-password";

export interface OtpSession {
  email: string;
  registrationId?: string;
  registrationExpiresAt?: number;
  deliveryStatus?: RegistrationOtpResponse["deliveryStatus"];
  otpExpiresAt: number;
  resendAt: number;
  lockUntil: number;
}

export function registrationSession(
  email: string,
  response: RegistrationOtpResponse,
  now = Date.now(),
  previous?: OtpSession | null,
): OtpSession {
  const sameRegistration = response.resumed && previous?.registrationId === response.registrationId
    && previous?.email === email;
  return {
    email,
    registrationId: response.registrationId,
    registrationExpiresAt: now + response.registrationExpiresInSeconds * 1000,
    deliveryStatus: response.deliveryStatus ?? (sameRegistration ? previous.deliveryStatus : null),
    otpExpiresAt: now + response.otpExpiresInSeconds * 1000,
    resendAt: now + response.resendAvailableInSeconds * 1000,
    lockUntil: now + response.lockRemainingSeconds * 1000,
  };
}

export function rejectedRegistration(details: unknown) {
  const response = details as RegistrationOtpResponse | undefined;
  return response?.deliveryStatus === "REJECTED" && response.registrationId ? response : null;
}

export function otpWait(details: unknown) {
  if (typeof details === "number") return { lock: details, resend: 0 };
  const seconds = (details as { resendAvailableInSeconds?: number })?.resendAvailableInSeconds;
  return { lock: 0, resend: typeof seconds === "number" ? seconds : 0 };
}

export function otpTimes(session: OtpSession | null, now: number, timer = session) {
  const remaining = (until = 0) => Math.max(0, Math.ceil((until - now) / 1000));
  return {
    cooldown: remaining(timer?.resendAt),
    lock: remaining(timer?.lockUntil),
    expired: !!session?.registrationExpiresAt && now >= session.registrationExpiresAt,
    codeExpired: !!session && now >= session.otpExpiresAt,
  };
}

export function registrationNotice(session: OtpSession | null, codeExpired: boolean) {
  if (session?.deliveryStatus === "REJECTED") {
    return "Không thể gửi mã. Vui lòng yêu cầu mã mới sau thời gian chờ.";
  }
  if (codeExpired) {
    return session?.deliveryStatus
      ? "Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới."
      : "Hiện chưa có mã OTP hợp lệ. Vui lòng yêu cầu mã mới.";
  }
  if (session?.deliveryStatus === "UNKNOWN") {
    return "Chưa xác nhận được việc gửi thư. Nếu đã nhận mã, bạn vẫn có thể nhập mã.";
  }
  return "";
}

export function formatSeconds(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, "0")).join(":");
}

const memory: Partial<Record<Purpose, OtpSession | null>> = {};

export function readOtpSession(purpose: Purpose): OtpSession | null {
  let session: OtpSession | null;
  try {
    session = JSON.parse(sessionStorage.getItem("otp:" + purpose) ?? "null");
  } catch {
    session = memory[purpose] ?? null;
  }
  if (!session?.email || !Number.isFinite(session.otpExpiresAt)) return null;
  if (purpose === "register") {
    return session.registrationId && (session.registrationExpiresAt ?? 0) > Date.now() ? session : null;
  }
  return Math.max(session.otpExpiresAt, session.lockUntil, session.resendAt) > Date.now() ? session : null;
}

export function saveOtpSession(purpose: Purpose, session: OtpSession | null) {
  try {
    if (session) sessionStorage.setItem("otp:" + purpose, JSON.stringify(session));
    else sessionStorage.removeItem("otp:" + purpose);
  } catch {
    memory[purpose] = session;
  }
}
