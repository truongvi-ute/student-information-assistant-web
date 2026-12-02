import React, { ReactNode } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check, X } from "@/components/icons/hugeicons";
import { motion, useReducedMotion } from "framer-motion";
import { UteChatbotLogo } from "@/components/brand/UteChatbotLogo";
import { ROUTES } from "@/routes";

export interface AuthProgressStep {
  label: string;
  status: "done" | "current" | "upcoming";
}

interface AuthLayoutProps {
  children: ReactNode;
  title?: string;
  description?: string;
  headline?: string;
  subheadline?: string;
  steps?: AuthProgressStep[];
  heroContent?: ReactNode;
  wide?: boolean;
  hideBackToChatbot?: boolean;
}

const DEFAULT_HIGHLIGHTS = [
  "Tra cứu quy chế kèm trích dẫn trang gốc",
  "Lưu lịch sử hỏi đáp AI theo tài khoản",
  "Kết nối trực tiếp cố vấn học tập",
];

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  children,
  title = "Tạo tài khoản | UTEChatBot HCMUTE",
  description = "Nền tảng hỗ trợ tra cứu thông tin và tư vấn học tập cho sinh viên HCMUTE.",
  headline = "Thông tin học vụ rõ ràng trong tầm tay.",
  subheadline = "Trợ lý hỏi đáp quy chế đào tạo HCMUTE kèm trích dẫn văn bản gốc và kênh tư vấn trực tiếp.",
  steps,
  heroContent,
  wide = false,
  hideBackToChatbot = false,
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div className="registration-scope min-h-dvh bg-white text-[#0B1A33] selection:bg-[#E7EFFB]">
        <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-[minmax(380px,42%)_1fr]">
          {/* Left Deep Navy Architectural Canvas */}
          <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#08152B] px-10 py-10 text-[#F8FBFF]">
            {/* Atmospheric Campus Horizon */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%]"
            >
              <Image
                src="/assets/images/hcmute-campus-hero.jpg"
                alt=""
                fill
                unoptimized
                sizes="42vw"
                className="object-cover object-bottom opacity-38 select-none"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, #08152B 0%, rgba(8,21,43,0.55) 48%, rgba(8,21,43,0.92) 100%)",
                }}
              />
            </div>

            {/* Brand Lockup */}
            <div className="relative z-10 flex items-center justify-between">
              {!hideBackToChatbot && (
                <Link
                  href={ROUTES.PUBLIC.HOME}
                  aria-label="UTEChatBot - Phòng Đào tạo HCMUTE"
                  className="inline-flex w-fit items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#08152B]"
                >
                  <span className="relative h-9.5 w-9.5 shrink-0 overflow-hidden rounded-full bg-white ring-1 ring-white/25">
                    <Image
                      src="/assets/images/hcmute-logo.png"
                      alt="Biểu trưng Trường ĐH Công nghệ Kỹ thuật TP.HCM"
                      width={52}
                      height={52}
                      priority
                      className="absolute -top-[1px] left-1/2 h-[136%] w-[136%] max-w-none -translate-x-1/2 object-cover object-top"
                    />
                  </span>
                  <span className="flex min-w-0 flex-col pt-1.5">
                    <UteChatbotLogo tone="dark" size="sm" />
                    <span className="mt-0.5 text-[12px] font-medium leading-tight text-[#C0CDE2]">
                      Phòng Đào tạo · HCMUTE
                    </span>
                  </span>
                </Link>
              )}
            </div>

            {/* Editorial Centerpiece + Step Progression Rail */}
            <div className="relative z-10 my-auto py-8">
              {heroContent ? (
                heroContent
              ) : (
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0.9, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.24 }}
                >
                  <h2 className="font-display text-[32px] xl:text-[36px] font-bold leading-[1.16] tracking-[-0.025em] text-white max-w-[16ch]">
                    {headline}
                  </h2>
                  <p className="mt-3.5 max-w-[38ch] text-[15px] leading-[1.6] text-[#C0CDE2]">
                    {subheadline}
                  </p>

                  {steps && steps.length > 0 ? (
                    <ol
                      aria-label="Tiến trình xác thực tài khoản"
                      className="relative mt-9 space-y-5"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute bottom-3 left-[11px] top-3 w-px bg-white/18"
                      />
                      {steps.map((step, index) => (
                        <li
                          key={step.label}
                          className="relative flex items-center gap-3.5"
                        >
                          <span
                            aria-hidden="true"
                            className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold tabular-nums ${
                              step.status === "done"
                                ? "bg-[#0E4DA4] text-white ring-2 ring-[#8CB4F0]/50"
                                : step.status === "current"
                                  ? "bg-white text-[#08152B] ring-4 ring-white/20"
                                  : "border border-white/30 bg-[#08152B] text-[#8CB4F0]"
                            }`}
                          >
                            {step.status === "done" ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              index + 1
                            )}
                          </span>
                          <span
                            className={`text-[15px] ${
                              step.status === "current"
                                ? "font-semibold text-white"
                                : step.status === "done"
                                  ? "font-medium text-[#C0CDE2]"
                                  : "text-[#8CB4F0]"
                            }`}
                          >
                            {step.label}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <div className="relative mt-9 pt-2">
                      <span
                        aria-hidden="true"
                        className="absolute bottom-2.5 left-[5px] top-4 w-px bg-white/18"
                      />
                      <ul className="relative space-y-4 text-[15px] text-[#E2EBF8]">
                        {DEFAULT_HIGHLIGHTS.map((item) => (
                          <li key={item} className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="h-[11px] w-[11px] shrink-0 rounded-full border-2 border-[#8CB4F0] bg-[#08152B]"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </motion.div>
              )}
            </div>

            {/* Bottom Navigation */}
            <div className="relative z-10 flex items-center justify-between gap-4 border-t border-white/12 pt-5 text-[13px]">
              {!hideBackToChatbot && (
                <Link
                  href={ROUTES.PUBLIC.HOME}
                  className="inline-flex items-center gap-1.5 font-medium text-[#C0CDE2] transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-sm"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quay lại trang giới thiệu</span>
                </Link>
              )}
              <span className="text-[#8CB4F0]">Đồ án TLCN HCMUTE</span>
            </div>
          </aside>

          {/* Right Porcelain Form Stage (No nested Card cage) */}
          <div className="relative flex min-h-dvh min-w-0 flex-col bg-white">
            {/* Top Utility Bar */}
            <div className="flex items-center justify-between gap-4 px-5 pt-5 sm:px-8 lg:justify-end">
              {!hideBackToChatbot && (
                <Link
                  href={ROUTES.PUBLIC.HOME}
                  aria-label="UTEChatBot Trang chủ"
                  className="inline-flex items-center gap-1.5 text-[#0B1A33] lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] rounded-lg"
                >
                  <Image
                    src="/assets/images/hcmute-logo.png"
                    alt="Biểu trưng Trường ĐH Công nghệ Kỹ thuật TP.HCM"
                    width={32}
                    height={32}
                    className="h-8 w-8 object-contain"
                  />
                  <UteChatbotLogo
                    tone="light"
                    size="sm"
                    className="translate-y-[1.5px]"
                  />
                </Link>
              )}

              {!hideBackToChatbot && (
                <Link
                  href={ROUTES.PUBLIC.CHATBOT}
                  aria-label="Đóng và mở Chatbot"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#DCE4F0] bg-[#F6F8FC] px-3 text-[13px] font-medium text-[#3B4D66] transition-colors duration-150 hover:border-[#C5D2E6] hover:text-[#0B1A33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4]"
                >
                  <span className="hidden sm:inline">Vào Chatbot</span>
                  <X className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>

            <main
              className={`flex flex-1 min-w-0 flex-col items-center justify-center px-5 py-8 sm:px-10 ${
                wide ? "lg:px-14" : "lg:px-16"
              }`}
            >
              {children}
            </main>
          </div>
        </div>
      </div>
    </>
  );
};
