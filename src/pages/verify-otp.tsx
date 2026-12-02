import dynamic from "next/dynamic";
import Head from "next/head";

const OtpView = dynamic(
  () => import("@/components/otp/OtpView").then((mod) => mod.OtpView),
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

export default function VerifyOtpPage() {
  return (
    <>
      <Head>
        <title>Xác thực mã OTP | UTEChatBot HCMUTE</title>
        <meta
          name="description"
          content="Nhập mã xác thực OTP gồm 6 chữ số để kích hoạt tài khoản UTEChatBot HCMUTE."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <OtpView />
    </>
  );
}
