import { ApiError, apiRequest } from "@/lib/api-client";
import type {
  OtpChallenge,
  ResetPasswordPayload,
  AuthPortal,
  AuthSession,
  LoginPayload,
  LoginSessionInfo,
  User,
} from "@/types/auth";

export const authApi = {
  requestPasswordReset: (accountName: string) =>
    apiRequest<OtpChallenge>("/auth/student/password-reset/request", {
      method: "POST",
      body: JSON.stringify({ accountName }),
    }),
  resetPassword: (payload: ResetPasswordPayload) =>
    apiRequest("/auth/student/password-reset/confirm", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  requestFirstLoginOtp: (accessToken: string, email: string) =>
    apiRequest<OtpChallenge>("/auth/student/first-login/request-otp", {
      accessToken,
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  completeFirstLogin: (
    accessToken: string,
    payload: ResetPasswordPayload & { email: string },
  ) =>
    apiRequest("/auth/student/first-login/complete", {
      accessToken,
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateProfile: (
    accessToken: string,
    payload: { email: string | null; phoneNumber: string | null },
  ) =>
    apiRequest<User>("/auth/profile", {
      accessToken,
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  updateAvatar: (accessToken: string, body: FormData) =>
    apiRequest<User>("/auth/profile/avatar", {
      accessToken,
      method: "POST",
      body,
    }),
  removeAvatar: (accessToken: string) =>
    apiRequest<User>("/auth/profile/avatar", { accessToken, method: "DELETE" }),
  revokeSession: (portal: AuthPortal, accessToken: string, sessionId: string) =>
    apiRequest(`/auth/${portal}/sessions/${encodeURIComponent(sessionId)}`, {
      accessToken,
      method: "DELETE",
    }),
  logoutAll: (portal: AuthPortal, accessToken: string) =>
    apiRequest(`/auth/${portal}/logout-all`, { accessToken, method: "POST" }),
  changePassword: (
    portal: AuthPortal,
    accessToken: string,
    payload: {
      currentPassword: string;
      newPassword: string;
      confirmNewPassword: string;
    },
  ) =>
    apiRequest(`/auth/${portal}/change-password`, {
      accessToken,
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  login: async (payload: LoginPayload) => {
    const session = await apiRequest<AuthSession>(
      "/auth/student/mobile/login",
      {
        method: "POST",
        credentials: "omit",
        body: JSON.stringify(payload),
      },
    );
    assertStudentAccount(session.user);
    return session;
  },

  getCurrentUser: async (accessToken: string) => {
    const user = await apiRequest<User>("/auth/me", { accessToken });
    assertStudentAccount(user);
    return user;
  },

  refresh: (portal: AuthPortal, refreshToken?: string | null) =>
    apiRequest<{ accessToken: string; refreshToken?: string }>(
      `/auth/${portal}/mobile/refresh-token`,
      {
        method: "POST",
        credentials: "omit",
        body: JSON.stringify({ refreshToken }),
      },
    ),

  logout: (portal: AuthPortal, accessToken: string) =>
    apiRequest<Record<string, never>>(`/auth/${portal}/logout`, {
      method: "POST",
      accessToken,
    }),

  sessions: (accessToken: string) =>
    apiRequest<LoginSessionInfo[]>("/auth/sessions", { accessToken }),
};

function assertStudentAccount(user: User) {
  if (user.role !== "STUDENT")
    throw new ApiError("Ứng dụng EStude chỉ dành cho học sinh.", 403);
}
