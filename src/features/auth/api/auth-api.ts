import { apiRequest } from "@/lib/api-client";
import type { AuthSession, LoginPayload, User } from "@/types/auth";

export const authApi = {
  login: (payload: LoginPayload) =>
    apiRequest<AuthSession>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getCurrentUser: (accessToken: string) =>
    apiRequest<User>("/auth/me", { accessToken }),

  logout: (accessToken: string) =>
    apiRequest<Record<string, never>>("/auth/logout", {
      method: "POST",
      accessToken,
    }),
};
