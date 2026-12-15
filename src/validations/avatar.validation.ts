export function validateAvatar(file: File): string | null {
  if (!file.size) return "Tệp ảnh trống. Vui lòng chọn ảnh khác.";
  if (file.size > 2 * 1024 * 1024) return "Ảnh không được vượt quá 2 MB.";
  const type = /\.png$/i.test(file.name) ? "image/png"
    : /\.jpe?g$/i.test(file.name) ? "image/jpeg" : null;
  if (!type || (file.type && file.type !== type)) return "Vui lòng chọn ảnh JPG, JPEG hoặc PNG.";
  return null;
}
