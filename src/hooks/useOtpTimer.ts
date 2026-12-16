import { useEffect, useState } from "react";
import { ApiClientError } from "@/lib/api/api-error";
import { otpTimes, otpWait, readOtpSession, saveOtpSession, type OtpSession } from "./otp-session";

export function useOtpTimer(purpose: "register" | "forgot-password") {
  const [session, setSession] = useState(() => readOtpSession(purpose));
  const [waitOnly, setWaitOnly] = useState<OtpSession | null>(null);
  const [now, setNow] = useState(Date.now);

  function updateSession(next: OtpSession | null) {
    setWaitOnly(null);
    setSession(next);
    setNow(Date.now);
    saveOtpSession(purpose, next);
  }

  function applyWait(error: unknown, email: string) {
    if (!(error instanceof ApiClientError) || error.status !== 429) return false;
    const wait = otpWait(error.details);
    const current = session?.email === email ? session : null;
    const time = Date.now();
    const next = {
      ...current,
      email,
      otpExpiresAt: current?.otpExpiresAt ?? time,
      resendAt: wait.resend ? time + wait.resend * 1000 : current?.resendAt ?? time,
      lockUntil: time + wait.lock * 1000,
    };
    // Chờ gửi lại ở email khác không được thay thế lượt đăng ký hiện có.
    if (purpose === "register" && !current?.registrationId) {
      setWaitOnly(next);
      setNow(time);
    } else {
      updateSession(next);
    }
    return true;
  }

  const timer = waitOnly ?? session;
  const until = Math.max(session?.registrationExpiresAt ?? 0, timer?.resendAt ?? 0, timer?.lockUntil ?? 0);
  useEffect(() => {
    if (!until) return;
    const update = () => {
      setNow(Date.now);
      if (Date.now() >= until) clearInterval(timer);
    };
    const timer = setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [until]);
  return { session, updateSession, applyWait, ...otpTimes(session, now, timer) };
}
