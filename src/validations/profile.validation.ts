import type { ProfileFields } from "@/types/profile";

export type ProfileErrors = Partial<Record<keyof ProfileFields | "file" | "form", string>>;

export function validateProfile(fields: ProfileFields): ProfileErrors {
  const errors: ProfileErrors = {};
  const name = fields.fullName.replace(/[\p{Zs}\u200B\uFEFF]/gu, " ").trim();
  if (!name) errors.fullName = "Vui lòng nhập họ và tên.";
  else if (name.length > 150) errors.fullName = "Họ và tên không được vượt quá 150 ký tự.";

  const phone = fields.phoneNumber?.trim();
  if (phone && !/^[0-9]{10}$/.test(phone)) {
    errors.phoneNumber = "Số điện thoại phải gồm đúng 10 chữ số.";
  }
  return errors;
}

export function profileServerError(status: number, message: string): ProfileErrors {
  if (status === 413 || (status === 400 && /avatar/i.test(message))) {
    return { file: "Vui lòng chọn ảnh JPG, JPEG hoặc PNG hợp lệ, tối đa 2 MB." };
  }
  if (status === 400) {
    if (/^Major /i.test(message)) return { majorId: "Ngành này không còn khả dụng. Vui lòng chọn lại." };
    if (/^Education system /i.test(message)) return { educationSystemId: "Hệ đào tạo này không còn khả dụng. Vui lòng chọn lại." };
    if (/^Cohort /i.test(message)) return { cohortId: "Khóa này không còn khả dụng. Vui lòng chọn lại." };
    if (/^Full name/i.test(message)) return { fullName: "Vui lòng nhập họ và tên từ 1 đến 150 ký tự." };
    if (/^Phone number/i.test(message)) return { phoneNumber: "Số điện thoại phải gồm đúng 10 chữ số." };
  }
  if (status === 403) return { form: "Bạn không có quyền cập nhật hồ sơ này." };
  if (status === 503) return { form: "Chưa thể lưu ảnh đại diện. Vui lòng thử lại sau." };
  return { form: "Chưa thể lưu thông tin cá nhân. Vui lòng thử lại." };
}
