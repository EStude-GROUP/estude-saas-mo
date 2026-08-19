export type UserRole = "ADMIN" | "TEACHER" | "STUDENT";

export interface User {
  id: string;
  fullName: string;
  accountName: string;
  role: UserRole;
  status: "PENDING" | "ACTIVE" | "INACTIVE" | "LOCKED";
  avatarUrl: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface LoginPayload {
  accountName: string;
  password: string;
}

export interface AuthSession {
  accessToken: string;
  user: User;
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
