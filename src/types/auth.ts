export type UserRole = "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
export type AuthPortal = "admin" | "teacher" | "student" | "parent";

export interface User {
  id: string;
  fullName: string;
  accountName: string;
  role: UserRole;
  status: "PENDING" | "ACTIVE" | "INACTIVE" | "LOCKED";
  avatarUrl: string | null;
  phoneNumber?: string | null;
  email?: string | null;
  gender?: "M" | "F" | null;
  birthday?: string | null;
  provinceCity?: string | null;
  wardCommune?: string | null;
  specificAddress?: string | null;
  degree?: string | null;
  course?: string | null;
  grade?: string | null;
  assignedClass?: { id: string; code: string; name: string } | null;
  assignedClasses?: Array<{ id: string; code: string; name: string }>;
  createdAt: string;
  updatedAt?: string;
  requiresFirstLoginSetup?: boolean;
  emailVerifiedAt?: string | null;
  lastLoginAt: string | null;
}

export interface LoginPayload {
  accountName: string;
  password: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken?: string;
  user: User;
}

export interface LoginSessionInfo {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: string;
  createdAt: string;
  current: boolean;
}

interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
}

interface ApiFailure {
  success: false;
  message: string;
  errors?: string[];
}

export type ApiEnvelope<T> = ApiSuccess<T> | ApiFailure;

export interface OtpChallenge {
  challengeId: string;
  expiresIn: number;
  retryAfter: number;
}
export interface ResetPasswordPayload {
  challengeId: string;
  code: string;
  newPassword: string;
  confirmNewPassword: string;
}
