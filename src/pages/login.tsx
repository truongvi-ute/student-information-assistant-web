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
          Đăng nhập tài khoản | SIA HCMUTE
        </title>
        <meta
          name="description"
          content="Đăng nhập SIA HCMUTE để hỏi Chatbot và trao đổi với tư vấn viên."
          key="description"
        />
      </Head>

      <LoginView />
    </>
  );
}
