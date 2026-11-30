import dynamic from "next/dynamic";
import Head from "next/head";

const ChangePasswordView = dynamic(
  () =>
    import("@/components/change-password/ChangePasswordView").then(
      (mod) => mod.ChangePasswordView
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full min-h-screen bg-[#071a3d]"
        suppressHydrationWarning
      />
    ),
  }
);

export default function ChangePasswordPage() {
  return (
    <>
      <Head>
        <title>Đổi mật khẩu — HCMUTE Student Assistant</title>
        <meta
          name="description"
          content="Đổi mật khẩu bảo mật cho tài khoản HCMUTE Student Assistant."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <ChangePasswordView />
    </>
  );
}
