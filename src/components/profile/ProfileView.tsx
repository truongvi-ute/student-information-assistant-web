import { useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, Check, CheckCircle2 } from "@/components/icons/hugeicons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useAvatar } from "@/hooks/useAvatar";
import { ApiClientError } from "@/lib/api/api-error";
import { profileFields, profileService } from "@/services/profile.service";
import type { AccountProfile, ProfileFields } from "@/types/profile";
import { authStorage } from "@/utils/auth-storage";
import { createAvatarPreview } from "@/validations/avatar.validation";
import { profileServerError, validateProfile, type ProfileErrors } from "@/validations/profile.validation";
import { AcademicFields } from "./AcademicFields";

const roles = { STUDENT: "Sinh viên", ADVISOR: "Tư vấn viên", ADMIN: "Quản trị viên" };
const labelClass = "mb-1.5 block text-sm font-semibold";
const inputClass = "h-11 text-base aria-invalid:border-red-500";

export function ProfileView({ accountId }: { accountId: string }) {
  const [profile, setProfile] = useState<AccountProfile>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    profileService.get(accountId).then((data) => {
      if (!active) return;
      if (data.accountId !== accountId || (data.role === "STUDENT" && !data.studentProfile)
        || (data.role === "ADVISOR" && !data.advisorProfile)) {
        setFailed(true);
        return;
      }
      setProfile(data);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [accountId, retry]);

  if (failed) {
    return (
      <div role="alert" className="py-12 text-center text-[var(--ink-600)]">
        <p>Chưa tải được thông tin cá nhân.</p>
        <Button className="mt-3" variant="outline" onClick={() => {
          setFailed(false);
          setRetry((value) => value + 1);
        }}>Thử lại</Button>
      </div>
    );
  }
  if (!profile) return <p role="status" className="py-10 text-center text-[var(--ink-600)]">Đang tải hồ sơ…</p>;
  return <ProfileForm profile={profile} onSaved={setProfile} />;
}

function ProfileForm({ profile, onSaved }: { profile: AccountProfile; onSaved: (data: AccountProfile) => void }) {
  const { applyProfile } = useAuth();
  const { accountId, role, studentProfile, advisorProfile } = profile;
  const avatar = useAvatar(accountId);
  const picker = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const focusError = useRef(false);
  const [fields, setFields] = useState(() => profileFields(profile));
  const [selection, setSelection] = useState<{ file: File; url: string } | null>();
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [catalogRevision, setCatalogRevision] = useState(0);
  const saved = profileFields(profile);
  const changed = selection !== undefined || (Object.keys(saved) as (keyof ProfileFields)[])
    .some((key) => saved[key] !== fields[key]);
  const preview = selection === null ? undefined : selection?.url ?? avatar?.url;
  const note = role === "STUDENT" ? "academicContext" : "note";

  useEffect(() => () => {
    if (selection) URL.revokeObjectURL(selection.url);
  }, [selection]);

  useEffect(() => {
    if (!focusError.current || saving || checking) return;
    focusError.current = false;
    const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!field) return;
    const target = field.matches(":disabled") ? document.getElementById(field.id + "-error") : field;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [errors, saving, checking]);

  function change(field: keyof ProfileFields, value: string) {
    setFields({ ...fields, [field]: value });
    setErrors({ ...errors, [field]: undefined, form: undefined });
    setSuccess(false);
  }

  function reset(data: AccountProfile) {
    setFields(profileFields(data));
    setSelection(undefined);
    setErrors({});
    setSuccess(false);
  }

  function syncProfile(data: AccountProfile, action: "save" | "reload") {
    if (authStorage.getAccountId() !== accountId || data.accountId !== accountId) return;
    applyProfile(accountId, data.fullName, action === "reload" || selection !== undefined);
    onSaved(data);
    reset(data);
    setUnconfirmed(false);
    setSuccess(action === "save");
    if (studentProfile) setCatalogRevision((value) => value + 1);
  }

  async function reloadProfile() {
    setSaving(true);
    try {
      syncProfile(await profileService.get(accountId), "reload");
    } catch {
      setErrors({ form: "Chưa tải được hồ sơ. Vui lòng kiểm tra kết nối và thử lại." });
    } finally {
      setSaving(false);
    }
  }

  async function choose(file?: File) {
    if (!file) return;
    setSuccess(false);
    setChecking(true);
    try {
      const next = await createAvatarPreview(file);
      if (!picker.current) return URL.revokeObjectURL(next.url);
      setSelection(next);
      setErrors({ ...errors, file: undefined, form: undefined });
    } catch (error) {
      focusError.current = true;
      setErrors({ ...errors, file: error instanceof Error ? error.message : "Chưa thể xem trước ảnh." });
    } finally {
      setChecking(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || checking || unconfirmed || !changed || errors.file) return;
    const invalid = validateProfile(fields);
    focusError.current = true;
    setErrors(invalid);
    if (Object.keys(invalid).length) return;
    setSaving(true);
    try {
      const data = await profileService.update(profile, fields, selection === null ? null : selection?.file);
      syncProfile(data, "save");
    } catch (error) {
      if (error instanceof ApiClientError && (error.error?.code === "NETWORK_ERROR" ||
        (error.error?.code === "INVALID_JSON_RESPONSE" && error.status === 200))) {
        setUnconfirmed(true);
        setErrors({ form: "Chưa xác nhận được kết quả lưu. Tải lại hồ sơ sẽ thay nội dung đang nhập bằng dữ liệu trên máy chủ." });
        return;
      }
      const problem = error instanceof ApiClientError
        ? profileServerError(error.status, error.message)
        : { form: "Chưa thể lưu thông tin cá nhân. Vui lòng thử lại." };
      setErrors(problem);
      if (problem.majorId || problem.educationSystemId || problem.cohortId) {
        setCatalogRevision((value) => value + 1);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={save} noValidate className="@container mx-auto max-w-3xl text-[var(--ink-950)]">
      <fieldset disabled={saving || checking || unconfirmed} className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4 border-b border-[var(--border)] pb-6 @xl:flex-nowrap">
          <input ref={picker} hidden type="file" accept=".jpg,.jpeg,.png" aria-label="Tệp ảnh đại diện"
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              event.target.value = "";
            }} />
          <button type="button" aria-label="Chọn tệp ảnh đại diện" onClick={() => picker.current?.click()}
            className="group relative shrink-0 cursor-pointer rounded-full focus-visible:outline-offset-4">
            <UserAvatar key={preview} name={fields.fullName.trim() || profile.fullName} avatarUrl={preview}
              className="size-16 border-0 [&>span]:bg-[var(--accent-soft)] [&>span]:text-2xl [&>span]:text-[var(--accent-800)] @lg:size-20" />
            <span className="absolute -right-1 -bottom-0.5 grid size-8 place-items-center rounded-full border-[3px] border-white bg-[var(--navy-900)] text-white motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5">
              <Camera className="size-4" />
            </span>
          </button>
          <div className="min-w-0 flex-1 wrap-anywhere">
            <h2 className="font-display text-xl font-semibold tracking-tight @lg:text-[22px]">{profile.fullName}</h2>
            <p className="mt-0.5 text-[15px] text-[var(--ink-600)]">{profile.email}</p>
            <p className="mt-1 text-sm font-medium text-[var(--accent-800)]">{roles[role]}</p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 @xl:block @xl:w-auto @xl:text-right">
            <div className="flex items-center gap-4 @xl:justify-end">
              <Button type="button" variant="outline" onClick={() => picker.current?.click()}
                aria-invalid={!!errors.file} aria-describedby={errors.file ? "avatar-error" : undefined}>
                {checking ? "Đang kiểm tra…" : preview ? "Thay ảnh" : "Chọn ảnh"}
              </Button>
              {(selection !== undefined || avatar?.url || errors.file) && (
                <Button type="button" variant="link" className="px-0 text-sm" onClick={() => {
                  setSelection(selection !== undefined || errors.file ? undefined : null);
                  setErrors({ ...errors, file: undefined, form: undefined });
                  setSuccess(false);
                }}>
                  {selection !== undefined || errors.file ? "Hoàn tác" : "Xóa ảnh"}
                </Button>
              )}
            </div>
            <p className="text-sm text-[var(--ink-600)] @xl:mt-1.5" role="status">
              {selection === null ? "Ảnh sẽ bị xóa khi lưu." : selection ? "Ảnh xem trước · Chưa lưu" : "JPG hoặc PNG · Tối đa 2 MB"}
            </p>
          </div>
        </div>
        {avatar?.failed && selection === undefined && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-[var(--ink-600)]">
            <span role="status">Chưa tải được ảnh hiện tại.</span>
            <Button type="button" variant="link" className="px-0" onClick={() => applyProfile(accountId, undefined, true)}>
              Thử lại
            </Button>
          </div>
        )}
        {errors.file && <p id="avatar-error" role="alert" className="mt-2 text-sm text-red-700">{errors.file}</p>}

        <div className="py-5">
          <label htmlFor="fullName" className={labelClass}>Họ và tên</label>
          <Input id="fullName" autoComplete="name" required value={fields.fullName} className={inputClass}
            aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? "name-error" : undefined}
            onChange={(event) => change("fullName", event.target.value)} />
          {errors.fullName && <p id="name-error" role="alert" className="mt-1 text-sm text-red-700">{errors.fullName}</p>}
        </div>

        {(studentProfile || advisorProfile) && (
          <section className="space-y-4 border-t border-[var(--border)] py-5">
            <h3 className="font-display text-lg font-semibold tracking-tight">
              {studentProfile ? "Thông tin học vụ" : "Thông tin liên hệ"}
            </h3>
            {studentProfile && <AcademicFields key={catalogRevision} profile={profile} fields={fields} errors={errors} onChange={change} />}
            {advisorProfile && (
              <div className="grid gap-4 @lg:grid-cols-2">
                <div>
                  <label htmlFor="department" className={labelClass}>Phòng ban</label>
                  <Input id="department" value={advisorProfile.departmentName} readOnly className="h-11 bg-slate-50 text-base text-[var(--ink-600)]" />
                </div>
                <div>
                  <label htmlFor="phoneNumber" className={labelClass}>Số điện thoại</label>
                  <Input id="phoneNumber" type="tel" inputMode="numeric" autoComplete="tel" className={inputClass}
                    value={fields.phoneNumber} onChange={(event) => change("phoneNumber", event.target.value)}
                    aria-invalid={!!errors.phoneNumber} aria-describedby={errors.phoneNumber ? "phone-error" : undefined} />
                  {errors.phoneNumber && <p id="phone-error" role="alert" className="mt-1 text-sm text-red-700">{errors.phoneNumber}</p>}
                </div>
              </div>
            )}
            <div>
              <label htmlFor={note} className={labelClass}>{studentProfile ? "Thông tin học vụ bổ sung" : "Ghi chú"}</label>
              <textarea id={note} rows={3} value={fields[note]} onChange={(event) => change(note, event.target.value)}
                placeholder={studentProfile ? "Ví dụ: Chuyên ngành Công nghệ phần mềm" : "Ví dụ: Thời gian tiếp nhận tư vấn"}
                className="block w-full resize-y rounded-lg border border-[#C5D2E6] px-3 py-2 outline-none placeholder:text-[#6B7F9B] focus:border-[var(--accent-700)] focus:ring-2 focus:ring-[var(--accent-soft)]" />
            </div>
          </section>
        )}
      </fieldset>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border)] bg-white py-4">
        {success && <p role="status" className="mr-auto flex items-center gap-1.5 text-sm text-emerald-800"><CheckCircle2 className="size-4" />Đã lưu thay đổi.</p>}
        {errors.form && <p role="alert" className="mr-auto text-sm text-red-700">{errors.form}</p>}
        {unconfirmed ? (
          <Button type="button" variant="outline" disabled={saving} onClick={reloadProfile}>
            {saving ? "Đang tải…" : "Tải lại hồ sơ"}
          </Button>
        ) : (
          <>
            <Button type="button" variant="ghost" disabled={saving || checking} onClick={() => reset(profile)}>Hủy</Button>
            <Button type="submit" variant="ink" className="h-10 text-[15px]" disabled={!changed || saving || checking || !!errors.file}>
              <Check />{saving ? "Đang lưu…" : "Lưu thay đổi"}
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
