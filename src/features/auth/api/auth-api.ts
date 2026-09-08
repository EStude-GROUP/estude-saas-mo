import { apiRequest } from "@/lib/api-client";
import type { AuthPortal, AuthSession, LoginPayload, LoginSessionInfo, User } from "@/types/auth";

export const authApi = {
  login: (portal: AuthPortal, payload: LoginPayload) =>
    apiRequest<AuthSession>(`/auth/${portal}/login`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getCurrentUser: (accessToken: string) =>
    apiRequest<User>("/auth/me", { accessToken }),

  refresh: (portal: AuthPortal) =>
    apiRequest<{ accessToken: string }>(`/auth/${portal}/refresh-token`, { method: "POST" }),

  logout: (portal: AuthPortal, accessToken: string) =>
    apiRequest<Record<string, never>>(`/auth/${portal}/logout`, {
      method: "POST",
      accessToken,
    }),

  sessions: (accessToken: string) =>
    apiRequest<LoginSessionInfo[]>("/auth/sessions", { accessToken }),
};
