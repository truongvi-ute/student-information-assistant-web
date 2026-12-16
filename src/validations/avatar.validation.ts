export function validateAvatar(file: File): string | null {
  if (!file.size) return "Tệp ảnh trống. Vui lòng chọn ảnh khác.";
  if (file.size > 2 * 1024 * 1024) return "Ảnh không được vượt quá 2 MB.";
  const type = /\.png$/i.test(file.name) ? "image/png"
    : /\.jpe?g$/i.test(file.name) ? "image/jpeg" : null;
  if (!type || (file.type && file.type !== type)) return "Vui lòng chọn ảnh JPG, JPEG hoặc PNG.";
  return null;
}

export async function createAvatarPreview(file: File) {
  const problem = validateAvatar(file);
  if (problem) throw new Error(problem);

  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return { file, url };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("Không đọc được ảnh. Vui lòng chọn ảnh khác.");
  }
}
