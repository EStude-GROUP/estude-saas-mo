import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { authApi } from "@/features/auth/api/auth-api";
import { secureStorage } from "@/lib/storage";
import { ApiError, configureApiSession } from "@/lib/api-client";
import type { AuthPortal, AuthSession, LoginPayload, User } from "@/types/auth";

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  portal: AuthPortal | null;
  isRestoring: boolean;
  isSubmitting: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateUser: (user: User) => void;
  clearSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [portal, setPortal] = useState<AuthPortal | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const revision = useRef(0);

  const clearSession = useCallback(async () => {
    revision.current += 1;
    configureApiSession(null, null, null);
    setUser(null);
    setAccessToken(null);
    setPortal(null);
    await Promise.all([
      secureStorage.clearAccessToken(),
      secureStorage.clearPortal(),
    ]);
  }, []);

  useEffect(() => {
    configureApiSession(
      accessToken,
      portal
        ? async () => {
            const activeRevision = revision.current;
            const session = await authApi.refresh(portal);
            if (revision.current !== activeRevision)
              throw new ApiError("Phiên đăng nhập đã thay đổi.", 401);
            await secureStorage.setAccessToken(session.accessToken);
            setAccessToken(session.accessToken);
            return session.accessToken;
          }
        : null,
      () => {
        void clearSession();
      },
    );
  }, [accessToken, portal, clearSession]);

  useEffect(() => {
    async function restoreSession() {
      try {
        const [savedToken, savedPortal] = await Promise.all([
          secureStorage.getAccessToken(),
          secureStorage.getPortal(),
        ]);
        if (!savedToken) {
          setIsRestoring(false);
          return;
        }

        if (savedPortal !== "student")
          throw new Error("Ứng dụng chỉ dành cho học sinh.");

        let restoredToken = savedToken;
        let savedUser: User;
        try {
          savedUser = await authApi.getCurrentUser(restoredToken);
        } catch (error) {
          if (error instanceof ApiError && error.status === 403) throw error;
          const refreshed = await authApi.refresh(savedPortal);
          restoredToken = refreshed.accessToken;
          await secureStorage.setAccessToken(restoredToken);
          savedUser = await authApi.getCurrentUser(restoredToken);
        }
        setAccessToken(restoredToken);
        setPortal(savedPortal);
        setUser(savedUser);
      } catch {
        await Promise.all([
          secureStorage.clearAccessToken(),
          secureStorage.clearPortal(),
        ]);
      } finally {
        setIsRestoring(false);
      }
    }

    void restoreSession();
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    revision.current += 1;
    setIsSubmitting(true);
    try {
      const session: AuthSession = await authApi.login(payload);
      await Promise.all([
        secureStorage.setAccessToken(session.accessToken),
        secureStorage.setPortal("student"),
      ]);
      setAccessToken(session.accessToken);
      setPortal("student");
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

  const logoutAll = useCallback(async () => {
    if (!accessToken || !portal) return;
    await authApi.logoutAll(portal, accessToken);
    await clearSession();
  }, [accessToken, portal, clearSession]);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      portal,
      isRestoring,
      isSubmitting,
      login,
      logout,
      logoutAll,
      updateUser: setUser,
      clearSession,
    }),
    [
      accessToken,
      isRestoring,
      isSubmitting,
      login,
      logout,
      logoutAll,
      clearSession,
      portal,
      user,
    ],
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
