import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { authApi } from "@/features/auth/api/auth-api";
import { secureStorage } from "@/lib/storage";
import type { AuthPortal, AuthSession, LoginPayload, User } from "@/types/auth";

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  portal: AuthPortal | null;
  isRestoring: boolean;
  isSubmitting: boolean;
  login: (portal: AuthPortal, payload: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [portal, setPortal] = useState<AuthPortal | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearSession = useCallback(async () => {
    setUser(null);
    setAccessToken(null);
    setPortal(null);
    await Promise.all([secureStorage.clearAccessToken(), secureStorage.clearPortal()]);
  }, []);

  useEffect(() => {
    async function restoreSession() {
      const [savedToken, savedPortal] = await Promise.all([
        secureStorage.getAccessToken(),
        secureStorage.getPortal(),
      ]);
      if (!savedToken || !isAuthPortal(savedPortal)) {
        setIsRestoring(false);
        return;
      }

      try {
        let restoredToken = savedToken;
        let savedUser: User;
        try {
          savedUser = await authApi.getCurrentUser(restoredToken);
        } catch {
          const refreshed = await authApi.refresh(savedPortal);
          restoredToken = refreshed.accessToken;
          await secureStorage.setAccessToken(restoredToken);
          savedUser = await authApi.getCurrentUser(restoredToken);
        }
        if (portalForRole(savedUser.role) !== savedPortal) {
          throw new Error("Stored portal does not match the authenticated user role.");
        }
        setAccessToken(restoredToken);
        setPortal(savedPortal);
        setUser(savedUser);
      } catch {
        await Promise.all([secureStorage.clearAccessToken(), secureStorage.clearPortal()]);
      } finally {
        setIsRestoring(false);
      }
    }

    void restoreSession();
  }, []);

  const login = useCallback(async (selectedPortal: AuthPortal, payload: LoginPayload) => {
    setIsSubmitting(true);
    try {
      const session: AuthSession = await authApi.login(selectedPortal, payload);
      if (portalForRole(session.user.role) !== selectedPortal) {
        throw new Error("Phiên đăng nhập không thuộc cổng tài khoản đã chọn.");
      }
      await Promise.all([
        secureStorage.setAccessToken(session.accessToken),
        secureStorage.setPortal(selectedPortal),
      ]);
      setAccessToken(session.accessToken);
      setPortal(selectedPortal);
      setUser(session.user);
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      if (accessToken && portal) {
        await authApi.logout(portal, accessToken);
      }
    } catch {
      // The local session must still be cleared if the server is unavailable.
    } finally {
      await clearSession();
    }
  }, [accessToken, clearSession, portal]);

  const value = useMemo(
    () => ({ user, accessToken, portal, isRestoring, isSubmitting, login, logout }),
    [accessToken, isRestoring, isSubmitting, login, logout, portal, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function isAuthPortal(value: string | null): value is AuthPortal {
  return value === "admin" || value === "teacher" || value === "student" || value === "parent";
}

function portalForRole(role: User["role"]): AuthPortal {
  return role.toLowerCase() as AuthPortal;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}
