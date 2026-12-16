export interface AcademicOption {
  id: string;
  name: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface AcademicOptions {
  majors: AcademicOption[];
  educationSystems: AcademicOption[];
  cohorts: AcademicOption[];
}

export interface AccountProfile {
  accountId: string;
  fullName: string;
  email: string;
  role: "STUDENT" | "ADVISOR" | "ADMIN";
  studentProfile: {
    major: AcademicOption | null;
    educationSystem: AcademicOption | null;
    cohort: AcademicOption | null;
    academicContext: string | null;
  } | null;
  advisorProfile: {
    departmentName: string;
    phoneNumber: string | null;
    note: string | null;
  } | null;
}

export interface ProfileFields {
  fullName: string;
  majorId?: string;
  educationSystemId?: string;
  cohortId?: string;
  academicContext?: string;
  phoneNumber?: string;
  note?: string;
}
