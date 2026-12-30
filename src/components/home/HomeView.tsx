import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  FileText,
  Search,
} from "@/components/icons/hugeicons";
import { MainLayout } from "@/layouts/MainLayout";
import { useAuth } from "@/contexts/AuthContext";
import { ROUTES } from "@/routes";
import {
  HOME_CITATION_SAMPLES,
  HOME_HERO_VERIFIED_CITATION,
  HOME_QUICK_SUGGESTIONS,
  PUBLIC_REGULATIONS,
  WORKFLOW_STAGES,
} from "./homeSampleData";
import { HeroDepthStage, STUDIO_EASE } from "./MotionPrimitives";
import {
  FullPageDeck,
  HOME_DECK_SECTIONS,
  useDesktopDeckMode,
  type DeckSlide,
} from "./FullPageDeck";
import { LivingCitationStage } from "./LivingCitationStage";
import { InteractiveWorkflowStage, type WorkflowAction } from "./InteractiveWorkflowStage";
import { ContactFooterSection } from "./ContactFooterSection";

export const HomeView: React.FC = () => {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const { user, isAuthenticated } = useAuth();
  const isDeckMode = useDesktopDeckMode();

  const [quickPrompt, setQuickPrompt] = useState("");
  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
  const spotlightContainerRef = useRef<HTMLDivElement | null>(null);
  const spotlightListRef = useRef<HTMLUListElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [activeSampleId, setActiveSampleId] = useState(
    HOME_CITATION_SAMPLES[0].id
  );
  const [activeWorkflowId, setActiveWorkflowId] = useState(
    WORKFLOW_STAGES[0].id
  );
  const [deckState, setDeckState] = useState<{
    current: number;
    previous: number | null;
    direction: 1 | -1;
  }>({
    current: 0,
    previous: null,
    direction: 1,
  });

  const navigateToIndex = useCallback((nextIdx: number) => {
    const clamped = Math.max(0, Math.min(HOME_DECK_SECTIONS.length - 1, nextIdx));
    setDeckState((prev) => {
      if (clamped === prev.current) return prev;
      return {
        current: clamped,
        previous: prev.current,
        direction: clamped > prev.current ? 1 : -1,
      };
    });

    const targetId = HOME_DECK_SECTIONS[clamped].id;
    const hash = targetId === "top" ? "" : `#${targetId}`;
    if (window.location.hash !== hash) {
      void router.replace(router.asPath.split("#")[0] + hash, undefined, { scroll: false });
    }
  }, [router]);

  const navigateToSectionId = useCallback(
    (sectionId: string) => {
      const idx = HOME_DECK_SECTIONS.findIndex((item) => item.id === sectionId);
      if (idx !== -1) {
        navigateToIndex(idx);
      }
    },
    [navigateToIndex]
  );

  useEffect(() => {
    if (!isDeckMode) return;
    const hashId = window.location.hash.replace(/^#/, "");
    if (!hashId) return;
    const initialIdx = HOME_DECK_SECTIONS.findIndex((item) => item.id === hashId);
    if (initialIdx > 0) {
      const rafId = window.requestAnimationFrame(() => {
        setDeckState({ current: initialIdx, previous: null, direction: 1 });
      });
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [isDeckMode]);

  useEffect(() => {
    if (!isSpotlightOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        spotlightContainerRef.current &&
        !spotlightContainerRef.current.contains(event.target as Node)
      ) {
        setIsSpotlightOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (
          spotlightContainerRef.current?.contains(document.activeElement) &&
          document.activeElement !== searchInputRef.current
        ) {
          searchInputRef.current?.focus();
        }
        setIsSpotlightOpen(false);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSpotlightOpen]);

  const matchedRegulations = useMemo(() => {
    const query = quickPrompt.trim().toLowerCase();
    if (!query) {
      return PUBLIC_REGULATIONS.slice(0, 3);
    }
    const tokens = query.split(/\s+/).filter(Boolean);
    const hits = PUBLIC_REGULATIONS.filter((item) => {
      const haystack = [
        item.code,
        item.title,
        item.scope,
        ...item.keywords,
      ]
        .join(" ")
        .toLowerCase();
      return tokens.some((token) => haystack.includes(token));
    });
    return hits.slice(0, 3);
  }, [quickPrompt]);

  const role = user?.role?.toUpperCase();
  const isAdmin = isAuthenticated && role === "ADMIN";
  const isAdvisor = isAuthenticated && role === "ADVISOR";
  const isStaff = isAdmin || isAdvisor;
  const consultationHref = isAuthenticated
    ? ROUTES.PORTAL.CHAT
    : `${ROUTES.AUTH.LOGIN}?redirect=${encodeURIComponent(ROUTES.PORTAL.CHAT)}`;

  const footerPrimaryHref = isAdmin
    ? ROUTES.ADMIN.DOCUMENTS
    : isAdvisor
      ? ROUTES.PORTAL.CHAT
      : ROUTES.PUBLIC.CHATBOT;
  const footerPrimaryLabel = isAdmin
    ? "Vào Kho tài liệu"
    : isAdvisor
      ? "Mở Tư vấn trực tiếp"
      : "Mở Chatbot AI";
  const footerSecondaryHref = isAdmin
    ? ROUTES.ADMIN.USERS
    : isAdvisor
      ? ROUTES.ADVISOR.DOCUMENTS
      : consultationHref;
  const footerSecondaryLabel = isAdmin
    ? "Quản lý người dùng"
    : isAdvisor
      ? "Quản lý tài liệu"
      : "Nhắn tin với tư vấn viên";
  const footerSecondaryIcon: "chat" | "users" | "documents" = isAdmin
    ? "users"
    : isAdvisor
      ? "documents"
      : "chat";
  const footerSubtitle = isAdmin
    ? "Kiểm duyệt kho tài liệu tri thức, quản lý người dùng và danh mục đào tạo."
    : isAdvisor
      ? "Giải đáp câu hỏi trực tiếp từ sinh viên và quản lý tài liệu học vụ."
      : "Hỏi AI để nhận câu trả lời kèm nguồn trích dẫn hoặc nhắn tin với tư vấn viên.";

  const getWorkflowAction = (
    type: "chatbot" | "chat" | "portal"
  ): WorkflowAction => {
    if (type === "chatbot") {
      return isStaff
        ? { note: "Chỉ áp dụng cho Khách và Sinh viên" }
        : { href: ROUTES.PUBLIC.CHATBOT, label: "Mở Chatbot" };
    }
    if (type === "chat") {
      if (isAdmin) {
        return { note: "Chỉ áp dụng cho Sinh viên và Tư vấn viên" };
      }
      if (isAdvisor) {
        return { href: ROUTES.PORTAL.CHAT, label: "Mở hộp thư sinh viên" };
      }
      return { href: consultationHref, label: "Nhắn tin tư vấn" };
    }
    if (isAdmin) {
      return {
        href: ROUTES.ADMIN.DOCUMENTS,
        label: "Vào Kho tài liệu & Duyệt yêu cầu",
      };
    }
    if (isAdvisor) {
      return {
        href: ROUTES.ADVISOR.DOCUMENTS,
        label: "Mở Quản lý tài liệu",
      };
    }
    if (isAuthenticated) {
      return { note: "Dành cho Tư vấn viên và Quản trị viên" };
    }
    return { href: ROUTES.AUTH.LOGIN, label: "Đăng nhập cổng quản lý" };
  };

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    setIsSpotlightOpen(false);
    const cleaned = quickPrompt.trim();
    if (cleaned) {
      void router.push({
        pathname: ROUTES.PUBLIC.CHATBOT,
        query: { q: cleaned },
      });
      return;
    }
    void router.push(ROUTES.PUBLIC.CHATBOT);
  };

  const heroForeground = (
    <div className="hero-font-sans mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
      <h1
        className="mx-auto max-w-[760px] text-center font-bold tracking-[-0.02em] leading-[1.22] text-[var(--ink-950)] [text-wrap:balance]"
        style={{ fontSize: "clamp(min(8.5vw, 32px), 4.4vw, 56px)" }}
      >
        <span className="block">
          Hỏi quy chế{" "}
          <span className="whitespace-nowrap">học vụ.</span>
        </span>
        <span className="block">
          Có ngay{" "}
          <span className="hero-highlight-phrase">điều khoản gốc.</span>
        </span>
      </h1>

      <p className="mx-auto mt-4 max-w-[48ch] md:max-w-none text-[17px] leading-[1.6] text-[var(--ink-subtitle)]">
        Trả lời từ Quy chế và Chương trình đào tạo, kèm trích dẫn gốc để tự kiểm chứng.
      </p>

      {/* Hero Command Spotlight (Guest/Student) or Staff Quick Actions (Admin/Advisor) */}
      {isStaff ? (
        <div className="mx-auto mt-6 max-w-2xl">
          <div className="rounded-2xl border border-[var(--border-card)] bg-white/96 p-4 sm:p-5 shadow-[0_20px_50px_rgba(8,21,43,0.10)] backdrop-blur-md">
            <p className="text-[13px] font-semibold text-[var(--ink-muted-hero)]">
              Đang đăng nhập với vai trò{" "}
              <span className="text-[var(--ink-950)]">
                {isAdmin ? "Quản trị viên" : "Tư vấn viên"}
              </span>
            </p>
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
              {isAdmin ? (
                <>
                  <Link
                    href={ROUTES.ADMIN.DOCUMENTS}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[var(--cobalt-start)] to-[var(--cobalt-end)] px-5 text-[14.5px] font-semibold text-white shadow-[0_3px_12px_rgba(14,77,164,0.28)] hover:from-[var(--cobalt-hover)] hover:to-[var(--cobalt-start)] transition-[background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
                  >
                    <span>Vào Kho tài liệu</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href={ROUTES.ADMIN.USERS}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--border-card-flat)] bg-white px-4 text-[14.5px] font-semibold text-[var(--ink-950)] hover:border-[var(--cobalt-start)] hover:text-[var(--cobalt-start)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
                  >
                    Quản lý người dùng
                  </Link>
                  <Link
                    href={ROUTES.ADMIN.DEPARTMENTS}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--border-card-flat)] bg-white px-4 text-[14.5px] font-semibold text-[var(--ink-950)] hover:border-[var(--cobalt-start)] hover:text-[var(--cobalt-start)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
                  >
                    Danh mục đào tạo
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href={ROUTES.PORTAL.CHAT}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[var(--cobalt-start)] to-[var(--cobalt-end)] px-5 text-[14.5px] font-semibold text-white shadow-[0_3px_12px_rgba(14,77,164,0.28)] hover:from-[var(--cobalt-hover)] hover:to-[var(--cobalt-start)] transition-[background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
                  >
                    <span>Mở Tư vấn trực tiếp</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href={ROUTES.ADVISOR.DOCUMENTS}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--border-card-flat)] bg-white px-4 text-[14.5px] font-semibold text-[var(--ink-950)] hover:border-[var(--cobalt-start)] hover:text-[var(--cobalt-start)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
                  >
                    Quản lý tài liệu
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-center">
            <button
              type="button"
              aria-label={HOME_HERO_VERIFIED_CITATION.ariaLabel}
              onClick={() => {
                setActiveSampleId(HOME_HERO_VERIFIED_CITATION.sampleId);
                if (isDeckMode) {
                  navigateToSectionId("kiem-chung");
                } else {
                  document
                    .getElementById("kiem-chung")
                    ?.scrollIntoView({ behavior: shouldReduceMotion ? "auto" : "smooth" });
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--citation-amber-border)] bg-[var(--citation-amber-bg)] px-3 py-1 text-[13px] font-medium text-[var(--citation-amber-text)] transition-[filter,border-color] duration-150 hover:brightness-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
            >
              <BookOpen
                className="h-3.5 w-3.5 shrink-0 text-[var(--citation-amber-border)]"
                aria-hidden="true"
              />
              <span>{HOME_HERO_VERIFIED_CITATION.label}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            ref={spotlightContainerRef}
            className="relative mx-auto mt-6 max-w-2xl"
          >
            <motion.form
              onSubmit={handleQuickSubmit}
              initial={shouldReduceMotion ? false : { y: 14 }}
              animate={{ y: 0 }}
              transition={{
                duration: shouldReduceMotion ? 0 : 0.38,
                delay: shouldReduceMotion ? 0 : 0.08,
                ease: STUDIO_EASE,
              }}
              className="rounded-2xl border border-[var(--border-card)] bg-white/96 p-2 shadow-[0_20px_50px_rgba(8,21,43,0.10)] backdrop-blur-md transition-[border-color,box-shadow] duration-150 focus-within:border-[var(--cobalt-start)] focus-within:ring-2 focus-within:ring-[var(--focus-ring)]/25"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex flex-1 items-center">
                  <Search
                    className="pointer-events-none absolute left-3.5 h-4.5 w-4.5 text-[var(--ink-muted-hero)]"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={quickPrompt}
                    onFocus={() => setIsSpotlightOpen(true)}
                    onChange={(e) => {
                      setQuickPrompt(e.target.value);
                      setIsSpotlightOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown" && matchedRegulations.length > 0) {
                        e.preventDefault();
                        e.stopPropagation();
                        e.nativeEvent.stopPropagation();
                        setIsSpotlightOpen(true);
                        window.requestAnimationFrame(() => {
                          const firstLink =
                            spotlightListRef.current?.querySelector<HTMLAnchorElement>(
                              "a"
                            );
                          firstLink?.focus();
                        });
                      } else if (e.key === "Escape" && isSpotlightOpen) {
                        e.stopPropagation();
                        e.nativeEvent.stopPropagation();
                        setIsSpotlightOpen(false);
                      }
                    }}
                    aria-label="Nhập câu hỏi tra cứu quy chế HCMUTE"
                    placeholder="Tín chỉ ngành CNTT K2023?"
                    className="h-12 w-full rounded-xl bg-transparent pl-10 pr-3 text-[15px] text-[var(--ink-950)] placeholder:text-[var(--ink-muted-hero)] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[var(--cobalt-start)] to-[var(--cobalt-end)] px-6 text-[15px] font-semibold text-white shadow-[0_3px_12px_rgba(14,77,164,0.28)] hover:from-[var(--cobalt-hover)] hover:to-[var(--cobalt-start)] active:scale-[0.99] transition-[background-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 cursor-pointer"
                >
                  <span>Hỏi ngay</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.form>

            {!isAuthenticated && (
              <p className="mt-2.5 text-[13px] font-medium text-[var(--ink-muted-hero)] [text-wrap:balance]">
                Không cần đăng nhập · Tối đa 3 lượt hỏi mỗi phiên
              </p>
            )}

            <AnimatePresence>
              {isSpotlightOpen && matchedRegulations.length > 0 && (
                <motion.div
                  role="region"
                  aria-label="Gợi ý chủ đề học vụ"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: STUDIO_EASE }}
                  className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-[var(--border-card)] bg-white/98 text-left shadow-[0_24px_56px_rgba(11,26,51,0.14)] backdrop-blur-md"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--border-card)] px-4 py-2 text-[13px] font-medium text-[var(--ink-muted-hero)]">
                    <span>
                      {quickPrompt.trim()
                        ? "Nội dung liên quan có thể hỏi ngay"
                        : "Chủ đề học vụ thường tra cứu"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        searchInputRef.current?.focus();
                        setIsSpotlightOpen(false);
                      }}
                      className="min-h-8 shrink-0 rounded-sm px-1 text-[13px] font-semibold text-[var(--cobalt-start)] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                    >
                      Đóng
                    </button>
                  </div>
                  <ul
                    ref={spotlightListRef}
                    id="hero-spotlight-list"
                    className="max-h-36 divide-y divide-[var(--border-card)] overflow-y-auto overscroll-contain lg:max-h-[clamp(6rem,50dvh-230px,13rem)]"
                  >
                    {matchedRegulations.map((doc, idx) => (
                      <li key={doc.code}>
                        <Link
                          href={{
                            pathname: ROUTES.PUBLIC.CHATBOT,
                            query: { q: doc.sampleQuestion },
                          }}
                          onClick={() => setIsSpotlightOpen(false)}
                          onKeyDown={(e) => {
                            const links =
                              spotlightListRef.current?.querySelectorAll<HTMLAnchorElement>(
                                "a"
                              );
                            if (!links || links.length === 0) return;
                            if (e.key === "ArrowDown") {
                              e.preventDefault();
                              e.stopPropagation();
                              e.nativeEvent.stopPropagation();
                              links[(idx + 1) % links.length].focus();
                            } else if (e.key === "ArrowUp") {
                              e.preventDefault();
                              e.stopPropagation();
                              e.nativeEvent.stopPropagation();
                              if (idx === 0) {
                                searchInputRef.current?.focus();
                              } else {
                                links[idx - 1].focus();
                              }
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              e.stopPropagation();
                              e.nativeEvent.stopPropagation();
                              searchInputRef.current?.focus();
                              setIsSpotlightOpen(false);
                            }
                          }}
                          className="flex min-h-11 items-start justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-[var(--surface-mist)] active:bg-[#E1EAF7] focus-visible:bg-[var(--surface-mist)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--focus-ring)]"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <FileText
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cobalt-start)]"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-semibold leading-[1.38] text-[var(--ink-950)]">
                                {doc.title}
                              </p>
                              <p className="mt-0.5 text-[12px] leading-[1.4] text-[var(--ink-muted-hero)] tabular-nums">
                                {doc.code} · {doc.scope}
                              </p>
                            </div>
                          </div>
                          <span className="mt-0.5 shrink-0 text-[13px] font-semibold text-[var(--cobalt-start)]">
                            Hỏi AI →
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Secondary advisor handoff + verified corpus citation badge */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[14px] text-[var(--ink-muted-hero)]">
              <p>
                Cần hỗ trợ?{" "}
                <Link
                  href={consultationHref}
                  className="rounded-sm font-semibold text-[var(--cobalt-start)] hover:text-[var(--cobalt-hover)] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
                >
                  Kết nối tư vấn viên&nbsp;→
                </Link>
              </p>
              <button
                type="button"
                aria-label={HOME_HERO_VERIFIED_CITATION.ariaLabel}
                onClick={() => {
                  setActiveSampleId(HOME_HERO_VERIFIED_CITATION.sampleId);
                  if (isDeckMode) {
                    navigateToSectionId("kiem-chung");
                  } else {
                    document
                      .getElementById("kiem-chung")
                      ?.scrollIntoView({ behavior: shouldReduceMotion ? "auto" : "smooth" });
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--citation-amber-border)] bg-[var(--citation-amber-bg)] px-3 py-1 text-[13px] font-medium text-[var(--citation-amber-text)] transition-[filter,border-color] duration-150 hover:brightness-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
              >
                <BookOpen
                  className="h-3.5 w-3.5 shrink-0 text-[var(--citation-amber-border)]"
                  aria-hidden="true"
                />
                <span>{HOME_HERO_VERIFIED_CITATION.label}</span>
              </button>
            </div>
          </div>

          {/* Quick suggestions as interactive pill chips */}
          <div className="mx-auto mt-5 flex max-w-4xl flex-col items-center gap-2">
            <span className="text-[13px] font-semibold text-[var(--ink-muted-hero)]">
              Thử nhanh
            </span>
            <div className="grid w-full max-w-md grid-cols-1 gap-2 sm:flex sm:w-auto sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center">
              {HOME_QUICK_SUGGESTIONS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setQuickPrompt(item.query);
                    searchInputRef.current?.focus();
                    setIsSpotlightOpen(false);
                  }}
                  className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-card)] bg-white/95 px-3.5 py-2 text-center text-[13px] font-medium leading-[1.4] text-[var(--ink-950)] shadow-[0_1px_2px_rgba(11,26,51,0.04)] transition-[border-color,color,background-color] duration-150 hover:border-[var(--cobalt-start)] hover:text-[var(--cobalt-start)] hover:bg-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );

  const slides: DeckSlide[] = [
    {
      id: "top",
      surfaceClassName: "bg-[var(--surface-mist)]",
      content: (
        <HeroDepthStage
          deckMode={isDeckMode}
          isActiveSlide={!isDeckMode || deckState.current === 0}
          className={
            isDeckMode
              ? "relative flex flex-col justify-center overflow-hidden bg-[var(--surface-mist)] h-dvh pt-16 pb-[clamp(80px,11vh,132px)]"
              : "relative flex flex-col justify-center overflow-hidden bg-[var(--surface-mist)] min-h-[min(100dvh,760px)] pt-24 pb-[136px] sm:pt-28 sm:pb-[172px]"
          }
          foreground={heroForeground}
        >
          <Image
            src="/assets/images/hcmute-campus-hero.jpg"
            alt=""
            fill
            priority
            unoptimized
            sizes="100vw"
            className="object-cover object-[28%_bottom] sm:object-[center_84%] select-none"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(237,243,251,0.72) 0%, rgba(237,243,251,0.44) 40%, rgba(237,243,251,0.14) 74%, rgba(237,243,251,0.04) 100%), radial-gradient(ellipse 66% 56% at 50% 42%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.72) 52%, rgba(255,255,255,0) 100%)",
            }}
          />
        </HeroDepthStage>
      ),
    },
    {
      id: "kiem-chung",
      surfaceClassName: "bg-[#EEF3FA]",
      content: (
        <LivingCitationStage
          isDeckMode={isDeckMode}
          activeSampleId={activeSampleId}
          onSelectSampleId={setActiveSampleId}
          userRole={role}
        />
      ),
    },
    {
      id: "quy-trinh",
      surfaceClassName: "bg-[#F6F8FC]",
      content: (
        <InteractiveWorkflowStage
          isDeckMode={isDeckMode}
          activeWorkflowId={activeWorkflowId}
          onSelectWorkflowId={setActiveWorkflowId}
          getWorkflowAction={getWorkflowAction}
        />
      ),
    },
    {
      id: "lien-he",
      surfaceClassName: "bg-[#0B1A33]",
      content: (
        <ContactFooterSection
          isDeckMode={isDeckMode}
          primaryHref={footerPrimaryHref}
          primaryLabel={footerPrimaryLabel}
          secondaryHref={footerSecondaryHref}
          secondaryLabel={footerSecondaryLabel}
          secondaryIcon={footerSecondaryIcon}
          ctaSubtitle={footerSubtitle}
          onNavigateSection={isDeckMode ? navigateToSectionId : undefined}
        />
      ),
    },
  ];

  const activeSection = HOME_DECK_SECTIONS[deckState.current];

  return (
    <MainLayout
      activeSectionId={isDeckMode ? activeSection.id : undefined}
      headerTone={isDeckMode ? activeSection.headerTone : undefined}
      onNavigateSection={isDeckMode ? navigateToSectionId : undefined}
      lockedViewport={isDeckMode}
    >
      <FullPageDeck
        slides={slides}
        activeIndex={deckState.current}
        previousIndex={deckState.previous}
        direction={deckState.direction}
        onNavigateIndex={navigateToIndex}
        isDeckMode={isDeckMode}
      />
    </MainLayout>
  );
};
