import type { AppProps } from "next/app";
import Head from "next/head";
import { useRouter } from "next/router";
import { beVietnamPro, fraunces, sourceSans3 } from "@/styles/fonts";
import { ChatbotProvider } from "@/contexts/ChatbotContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { AppWorkspace } from "@/layouts/AppWorkspace";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { ROUTES } from "@/routes";
import { RouteGuard, getRouteConfig } from "@/routes";
import "@/styles/globals.css";

export default function NextApp({ Component, pageProps }: AppProps) {
  const router = useRouter();
  const routeConfig = getRouteConfig(router.pathname);

  const isChatPage =
    router.pathname === ROUTES.PORTAL.CHAT ||
    router.pathname === ROUTES.PUBLIC.CHATBOT;
  const isDocumentsPage =
    router.pathname === ROUTES.ADMIN.DOCUMENTS ||
    router.pathname === ROUTES.ADVISOR.DOCUMENTS;
  const isDashboardPage = routeConfig?.layout === "dashboard";
  const plainDashboard = router.pathname === ROUTES.ADMIN.USERS ||
    router.pathname === ROUTES.ADMIN.DEPARTMENTS ||
    router.pathname === ROUTES.PORTAL.PROFILE;

  const title = routeConfig?.title ?? "UTEChatBot";
  const description =
    routeConfig?.description ?? "Trợ lý thông tin sinh viên Trường ĐH Sư phạm Kỹ thuật TP.HCM";

  return (
    <div className={`${sourceSans3.variable} ${beVietnamPro.variable} ${fraunces.variable} font-sans min-h-screen`}>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} key="description" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <AuthProvider>
        <ChatbotProvider>
          <RouteGuard>
            {isChatPage || isDashboardPage ? (
              <AppWorkspace>
                {isDashboardPage && !isChatPage && !isDocumentsPage ? (
                  <DashboardLayout title={routeConfig?.title} plain={plainDashboard}>
                    <Component {...pageProps} />
                  </DashboardLayout>
                ) : (
                  <Component {...pageProps} />
                )}
              </AppWorkspace>
            ) : (
              <Component {...pageProps} />
            )}
          </RouteGuard>
        </ChatbotProvider>
      </AuthProvider>
    </div>
  );
}
