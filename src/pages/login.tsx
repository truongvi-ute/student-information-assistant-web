import dynamic from "next/dynamic";
import Head from "next/head";

const LoginView = dynamic(
  () => import("@/components/login/LoginView").then(
    (mod) => mod.LoginView
  ),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full min-h-screen bg-[#F6F8FC]"
        suppressHydrationWarning
      />
    ),
  }
);

export default function LoginPage() {
  return (
    <>
      <Head>
        <title>
          Đăng nhập tài khoản | UTEChatBot HCMUTE
        </title>
        <meta
          name="description"
          content="Đăng nhập tài khoản UTEChatBot HCMUTE để truy cập nền tảng trợ lý học tập và kết nối cố vấn."
          key="description"
        />
      </Head>

      <LoginView />
    </>
  );
}
