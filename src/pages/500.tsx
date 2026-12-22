export default function ServerErrorPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold">Chưa thể tải trang</h1>
      <p>Máy chủ đang gặp sự cố. Vui lòng thử lại sau.</p>
      <button type="button" onClick={() => window.location.reload()} className="font-medium underline underline-offset-4">
        Tải lại trang
      </button>
    </main>
  );
}
