import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold">Không tìm thấy trang</h1>
      <p>Trang bạn muốn xem không tồn tại hoặc đã được chuyển đi.</p>
      <Link href="/" className="font-medium underline underline-offset-4">Về trang chủ</Link>
    </main>
  );
}
