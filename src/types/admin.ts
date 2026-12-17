export type UserRoleType = "STUDENT" | "ADVISOR";
export type AccountStatusType = "ACTIVE" | "BLOCKED";

export interface ManagedUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRoleType;
  status: AccountStatusType;
  mustChangePassword: boolean;
  createdAt: string;
  // Hồ sơ Sinh viên (Bảng student_profiles)
  majorName?: string | null;
  educationSystemName?: string | null;
  cohortName?: string | null;
  // Hồ sơ Tư vấn viên (Bảng advisor_profiles)
  departmentName?: string | null;
  phoneNumber?: string | null;
  note?: string | null;
}

export interface AdminPage<T> {
  content: T[];
  page: {
    number: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
}

export type ManagedUserPage = AdminPage<ManagedUser>;

export interface CreateAdvisorRequest {
  fullName: string;
  email: string;
  departmentId: string;
  phoneNumber: string | null;
  note: string | null;
}

export interface CreateAdvisorResponse {
  id: string;
  fullName: string;
  email: string;
  initialPassword: string;
}

export type CategoryTabKey =
  | "MAJOR"
  | "EDUCATION_SYSTEM"
  | "COHORT"
  | "DEPARTMENT";

export type CategoryStatus = "ACTIVE" | "INACTIVE";

export interface CategoryItem {
  id: string;
  name: string;
  status: CategoryStatus;
  updatedAt: string;
}

export interface PendingRequestSummary {
  id: string;
  type: "ADD" | "UPDATE" | "DELETE";
  title: string;
  advisor: string;
  department: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  actor: string;
  action: string;
  target: string;
  time: string;
}

