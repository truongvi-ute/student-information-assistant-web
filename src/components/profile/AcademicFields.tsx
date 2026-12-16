import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { profileService } from "@/services/profile.service";
import type { AcademicOptions, AccountProfile, ProfileFields } from "@/types/profile";
import type { ProfileErrors } from "@/validations/profile.validation";

const catalogs = [
  { field: "majorId", key: "major", list: "majors", label: "Ngành đào tạo" },
  { field: "educationSystemId", key: "educationSystem", list: "educationSystems", label: "Hệ đào tạo" },
  { field: "cohortId", key: "cohort", list: "cohorts", label: "Khóa đào tạo" },
] as const;

interface AcademicFieldsProps {
  profile: AccountProfile;
  fields: ProfileFields;
  errors: ProfileErrors;
  onChange: (field: keyof ProfileFields, value: string) => void;
}

export function AcademicFields({ profile, fields, errors, onChange }: AcademicFieldsProps) {
  const [options, setOptions] = useState<AcademicOptions>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    profileService.getAcademicOptions(profile.accountId).then((data) => {
      if (active) setOptions(data);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [profile.accountId, retry]);

  return (
    <>
      {failed ? (
        <p role="alert" className="text-sm text-red-700">
          Chưa tải được danh mục đào tạo.
          <Button type="button" variant="link" onClick={() => {
            setFailed(false);
            setRetry((value) => value + 1);
          }}>Thử lại</Button>
        </p>
      ) : !options && <p role="status" className="text-sm text-[var(--ink-600)]">Đang tải danh mục…</p>}
      <div className="grid gap-4 @xs:grid-cols-2">
        {catalogs.map(({ field, key, list, label }) => {
          const current = profile.studentProfile?.[key];
          const items = options?.[list] ?? [];
          const selected = fields[field] ?? "";
          const missing = selected && !items.some((item) => item.id === selected);
          return (
            <div key={field} className={key === "major" ? "min-w-0 @xs:col-span-2" : "min-w-0"}>
              <label htmlFor={field} className="mb-1.5 block text-sm font-semibold">{label}</label>
              <select id={field} value={selected} disabled={!options}
                aria-invalid={!!errors[field]} aria-describedby={errors[field] ? field + "-error" : undefined}
                onChange={(event) => onChange(field, event.target.value)}
                className="h-11 w-full min-w-0 truncate rounded-lg border border-[#C5D2E6] bg-white px-2.5 text-base outline-none focus:border-[var(--accent-700)] focus:ring-2 focus:ring-[var(--accent-soft)] disabled:opacity-70 aria-invalid:border-red-500">
                <option value="">Chưa chọn</option>
                {missing && (
                  <option value={selected} disabled>
                    {current?.id === selected ? current.name : "Lựa chọn vừa thay đổi"}{options ? " (ngừng sử dụng)" : ""}
                  </option>
                )}
                {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              {errors[field] ? (
                <p id={field + "-error"} role="alert" tabIndex={-1} className="mt-1 text-sm text-red-700">{errors[field]}</p>
              ) : options && !items.length && (
                <p className="mt-1 text-sm text-[var(--ink-600)]">Chưa có lựa chọn đang hoạt động.</p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
