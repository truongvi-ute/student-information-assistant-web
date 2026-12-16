import assert from "node:assert/strict";
import test from "node:test";
import {
  formatSeconds, otpTimes, otpWait, readOtpSession, registrationSession,
  registrationNotice, rejectedRegistration, saveOtpSession,
} from "../otp-session.ts";

const email = "student@example.com";
const response = {
  registrationId: "current-id",
  registrationExpiresInSeconds: 600,
  otpExpiresInSeconds: 180,
  resendAvailableInSeconds: 60,
  lockRemainingSeconds: 0,
  deliveryStatus: "ACCEPTED",
};

test("registration timers follow elapsed time after returning to a background tab", () => {
  const session = registrationSession(email, response, 1000);
  assert.equal(otpTimes(session, 60999).cooldown, 1);
  assert.equal(otpTimes(session, 61000).cooldown, 0);
  assert.equal(otpTimes(session, 181000).codeExpired, true);
  assert.equal(otpTimes(session, 181000).expired, false);
  assert.equal(otpTimes(session, 601000).expired, true);
});

test("resuming honors zero cooldown and the shorter remaining registration lifetime", () => {
  const session = registrationSession(email, {
    ...response, resumed: true, deliveryStatus: null, resendAvailableInSeconds: 0,
    otpExpiresInSeconds: 17, registrationExpiresInSeconds: 17,
  }, 0);
  assert.equal(otpTimes(session, 0).cooldown, 0);
  assert.equal(otpTimes(session, 17000).expired, true);
});

test("verification lock and resend cooldown use different backend fields", () => {
  assert.deepEqual(otpWait(300), { lock: 300, resend: 0 });
  assert.deepEqual(otpWait({ resendAvailableInSeconds: 27 }), { lock: 0, resend: 27 });
  const session = registrationSession(email, { ...response, lockRemainingSeconds: 300 }, 0);
  assert.equal(formatSeconds(otpTimes(session, 60000).lock), "04:00");
  assert.equal(otpTimes(session, 300000).lock, 0);
});

test("rejected delivery keeps the registration available for resend, unknown delivery allows verification", () => {
  const rejected = { ...response, deliveryStatus: "REJECTED", otpExpiresInSeconds: 0 };
  assert.equal(rejectedRegistration(rejected).registrationId, response.registrationId);
  assert.equal(otpTimes(registrationSession(email, rejected, 0), 0).codeExpired, true);
  const unknown = { ...response, deliveryStatus: "UNKNOWN" };
  assert.equal(rejectedRegistration(unknown), null);
  assert.equal(otpTimes(registrationSession(email, unknown, 0), 0).codeExpired, false);
});

test("session storage isolates both flows and never retains OTP, password or response text", t => {
  const data = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
    getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key),
  }});
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous);
    else delete globalThis.sessionStorage;
  });
  const session = registrationSession(email, { ...response, otp: "012345", password: "example", message: "private" });
  saveOtpSession("register", session);
  assert.deepEqual(readOtpSession("register"), session);
  assert.doesNotMatch(data.get("otp:register"), /"otp":|"password":|"message":/);
  assert.equal(readOtpSession("forgot-password"), null);
  saveOtpSession("register", { ...session, registrationExpiresAt: 1 });
  assert.equal(readOtpSession("register"), null);
  data.set("otp:register", "malformed");
  assert.equal(readOtpSession("register"), null);
  saveOtpSession("register", null);
  assert.equal(data.size, 0);
});

test("a wait without an ID counts down without granting access to a registration", () => {
  const wait = { email, otpExpiresAt: 0, resendAt: 59_000, lockUntil: 0 };
  assert.equal(otpTimes(null, 0, wait).cooldown, 59);
  assert.equal(otpTimes(null, 3000, wait).cooldown, 56);
  assert.equal(otpTimes(null, 59_000, wait).cooldown, 0);
  const first = registrationSession("other@example.com", response, 0);
  const times = otpTimes(first, 3000, { ...wait, lockUntil: 300_000 });
  assert.equal(times.lock, 297);
  assert.equal(times.codeExpired, false);
  assert.equal(first.registrationId, response.registrationId);
});

test("resuming the same rejected delivery preserves the failure, not an expired code", () => {
  const rejected = registrationSession(email, { ...response, deliveryStatus: "REJECTED", otpExpiresInSeconds: 0 }, 0);
  const resume = { ...response, resumed: true, deliveryStatus: null, otpExpiresInSeconds: 0 };
  const same = registrationSession(email, resume, 5000, rejected);
  assert.equal(same.deliveryStatus, "REJECTED");
  assert.match(registrationNotice(same, true), /Không thể gửi mã/);
  const other = registrationSession(email, { ...resume, registrationId: "other-id" }, 5000, rejected);
  assert.equal(other.deliveryStatus, null);
  assert.match(registrationNotice(other, true), /chưa có mã OTP hợp lệ/);
  assert.equal(registrationSession("other@example.com", resume, 5000, rejected).deliveryStatus, null);
  assert.equal(registrationSession(email, response, 5000, rejected).deliveryStatus, "ACCEPTED");
});

test("an unconfirmed delivery remains usable after resume until its own expiry", () => {
  const pending = registrationSession(email, { ...response, deliveryStatus: "UNKNOWN" }, 0);
  const resumed = registrationSession(email, {
    ...response, deliveryStatus: null, resumed: true, otpExpiresInSeconds: 12,
  }, 5000, pending);
  assert.match(registrationNotice(resumed, false), /Chưa xác nhận/);
  assert.match(registrationNotice(resumed, otpTimes(resumed, 17_000).codeExpired), /đã hết hạn/);
});
