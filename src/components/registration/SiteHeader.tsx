import React from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { BookOpen, ArrowRight } from "@/components/icons/hugeicons";
import { ROUTES } from "@/routes";

export const SiteHeader: React.FC = () => {
  const router = useRouter();
  const isLoginPage = router.pathname === ROUTES.AUTH.LOGIN;

  const promptText = isLoginPage ? "Chưa có tài khoản?" : "Đã có tài khoản?";
  const actionText = isLoginPage ? "Đăng ký" : "Đăng nhập";
  const actionHref = isLoginPage ? ROUTES.AUTH.REGISTER : ROUTES.AUTH.LOGIN;

  return (
    <header
      className="w-full fixed top-0 left-0 z-30 h-14 sm:h-16 bg-[#071a3d]/90 backdrop-blur-md border-b border-white/10 pointer-events-auto"
      role="banner"
    >
      {/* Desktop Exact Canvas Header (xl) */}
      <div className="relative w-full max-w-[1448px] h-full mx-auto hidden xl:block">
        {/* Brand logo & title */}
        <Link
          href={ROUTES.PUBLIC.HOME}
          className="absolute -translate-y-1/2 flex items-center gap-2 text-white hover:opacity-90 transition-opacity"
          style={{
            left: "32px",
            top: "50%",
          }}
          aria-label="UTEChatBot HCMUTE Trang chủ"
        >
          <BookOpen className="w-[28px] h-[28px] text-white stroke-[2.2]" aria-hidden="true" />
          <span className="font-bold text-[18px] tracking-wide text-white ml-0.5">HCMUTE</span>
          <span className="text-white/40 text-[18px] font-light mx-1" aria-hidden="true">|</span>
          <span className="font-semibold text-[16px] text-white tracking-tight">STUDENT ASSISTANT</span>
        </Link>

        {/* Right: Combined Navigation and Auth Action (Keeps center 100% clear over the building) */}
        <div
          className="absolute -translate-y-1/2 flex items-center gap-5"
          style={{
            right: "32px",
            top: "50%",
          }}
        >
          <nav
            className="flex items-center gap-6 mr-1"
            aria-label="Điều hướng chính"
          >
            <Link
              href={`${ROUTES.PUBLIC.HOME}${ROUTES.PUBLIC.ABOUT}`}
              className="text-white/85 hover:text-white font-medium text-[14.5px] transition-colors"
            >
              Giới thiệu
            </Link>

            <Link
              href={`${ROUTES.PUBLIC.HOME}${ROUTES.PUBLIC.FEATURES}`}
              className="text-white/85 hover:text-white font-medium text-[14.5px] transition-colors"
            >
              Tính năng
            </Link>

            <Link
              href={`${ROUTES.PUBLIC.HOME}${ROUTES.PUBLIC.SUPPORT}`}
              className="text-white/85 hover:text-white font-medium text-[14.5px] transition-colors"
            >
              Hỗ trợ
            </Link>
          </nav>

          <div className="h-5 w-[1px] bg-white/20" aria-hidden="true" />

          <div className="flex items-center gap-3.5">
            <span className="text-white/80 text-[14px] font-normal">
              {promptText}
            </span>
            <Link
              href={actionHref}
              className="inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-white/85 text-white text-[14.5px] font-medium hover:bg-white/10 active:scale-95 transition-[background-color,transform] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy-950 backdrop-blur-md"
              style={{ width: "112px", height: "36px" }}
            >
              <span>{actionText}</span>
              <ArrowRight className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Responsive Header for screens < xl */}
      <div className="w-full h-full flex items-center justify-between px-4 sm:px-8 xl:hidden">
        <Link
          href={ROUTES.PUBLIC.HOME}
          className="flex items-center gap-2 text-white hover:opacity-90 transition-opacity"
          aria-label="HCMUTE TLCN AI Trang chủ"
        >
          <BookOpen className="w-[26px] h-[26px] sm:w-[30px] sm:h-[30px] text-white stroke-[2.2]" aria-hidden="true" />
          <span className="font-bold text-[17px] sm:text-[19px] tracking-wide text-white">HCMUTE</span>
          <span className="hidden sm:inline text-white/40 text-[16px] font-light" aria-hidden="true">|</span>
          <span className="hidden sm:inline font-semibold text-[16px] sm:text-[17px] text-white tracking-tight">TLCN AI</span>
        </Link>

        <div className="flex items-center gap-2.5 sm:gap-4">
          <span className="text-white/80 text-[13px] font-normal hidden sm:inline">
            {promptText}
          </span>
          <Link
            href={actionHref}
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-sm border-[1.5px] border-white/85 text-white text-[13px] sm:text-[14px] font-medium hover:bg-white/10 active:scale-95 transition-[background-color,transform] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-white"
            style={{ height: "36px" }}
          >
            <span>{actionText}</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
};
