import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { authApi } from "@/features/auth/api/auth-api";
import { secureStorage } from "@/lib/storage";
import type { AuthSession, LoginPayload, User } from "@/types/auth";

interface AuthContextValue {
  user: User | null;
  isRestoring: boolean;
  isSubmitting: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearSession = useCallback(async () => {
    setUser(null);
    setAccessToken(null);
    await secureStorage.clearAccessToken();
  }, []);

  useEffect(() => {
    async function restoreSession() {
      const savedToken = await secureStorage.getAccessToken();
      if (!savedToken) {
        setIsRestoring(false);
        return;
      }

      try {
        const savedUser = await authApi.getCurrentUser(savedToken);
        setAccessToken(savedToken);
        setUser(savedUser);
      } catch {
        await secureStorage.clearAccessToken();
      } finally {
        setIsRestoring(false);
      }
    }

    void restoreSession();
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    setIsSubmitting(true);
    try {
      const session: AuthSession = await authApi.login(payload);
      await secureStorage.setAccessToken(session.accessToken);
      setAccessToken(session.accessToken);
      setUser(session.user);
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      if (accessToken) {
        await authApi.logout(accessToken);
      }
    } catch {
      // The local session must still be cleared if the server is unavailable.
    } finally {
      await clearSession();
    }
  }, [accessToken, clearSession]);

  const value = useMemo(
    () => ({ user, isRestoring, isSubmitting, login, logout }),
    [isRestoring, isSubmitting, login, logout, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}
