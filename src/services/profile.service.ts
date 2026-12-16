import { apiClient } from "@/lib/api/api-client";
import type { AcademicOptions, AccountProfile, ProfileFields } from "@/types/profile";

export function profileFields(profile: AccountProfile): ProfileFields {
  const { fullName, role, studentProfile, advisorProfile } = profile;
  if (role === "STUDENT" && studentProfile) {
    return {
      fullName,
      majorId: studentProfile.major?.id ?? "",
      educationSystemId: studentProfile.educationSystem?.id ?? "",
      cohortId: studentProfile.cohort?.id ?? "",
      academicContext: studentProfile.academicContext ?? "",
    };
  }
  if (role === "ADVISOR" && advisorProfile) {
    return { fullName, phoneNumber: advisorProfile.phoneNumber ?? "", note: advisorProfile.note ?? "" };
  }
  return { fullName };
}

export const profileService = {
  get(accountId: string) {
    return apiClient.get<AccountProfile>("/users/me", { expectedAccountId: accountId });
  },

  getAcademicOptions(accountId: string) {
    return apiClient.get<AcademicOptions>("/users/me/academic-options", { expectedAccountId: accountId });
  },

  update(profile: AccountProfile, fields: ProfileFields, avatar?: File | null) {
    const body = new FormData();
    const saved = profileFields(profile);
    // Trường vắng mặt giữ giá trị cũ, chuỗi rỗng xóa thông tin tùy chọn.
    for (const key of Object.keys(saved) as (keyof ProfileFields)[]) {
      const value = fields[key];
      if (value !== undefined && value !== saved[key]) body.set(key, value.trim());
    }
    if (avatar === null) body.set("removeAvatar", "true");
    else if (avatar) body.set("file", avatar);
    return apiClient.patch<AccountProfile>("/users/me", body, { expectedAccountId: profile.accountId });
  },
};
