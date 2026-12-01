import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { configureTenantApiUrl } from "@/config/env";
import { authApi } from "@/features/auth/api/auth-api";
import { readSavedSchool, schoolApi } from "@/features/auth/api/school-api";
import { secureStorage } from "@/lib/storage";
import { ApiError, configureApiSession } from "@/lib/api-client";
import type { AuthPortal, LoginPayload, User } from "@/types/auth";
import type { School } from "@/types/school";

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  portal: AuthPortal | null;
  school: School | null;
  isRestoring: boolean;
  restoreError: string | null;
  retryRestore: () => void;
  isSubmitting: boolean;
  selectSchool: (school: School) => Promise<void>;
  changeSchool: () => Promise<void>;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateUser: (user: User) => void;
  clearSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function saveTokens(session: {
  accessToken: string;
  refreshToken?: string;
}) {
  await secureStorage.setAccessToken(session.accessToken);
  if (session.refreshToken)
    await secureStorage.setRefreshToken(session.refreshToken);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [portal, setPortal] = useState<AuthPortal | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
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
      secureStorage.clearRefreshToken(),
    ]);
  }, []);

  const changeSchool = useCallback(async () => {
    // Clear credentials before changing the request origin.
    await clearSession();
    await secureStorage.clearSchool();
    configureTenantApiUrl(null);
    setSchool(null);
    setRestoreError(null);
  }, [clearSession]);

  const selectSchool = useCallback(async (selected: School) => {
    const activeRevision = ++revision.current;
    const verified = await schoolApi.verify(selected);
    if (revision.current !== activeRevision)
      throw new ApiError("Trường đã thay đổi. Vui lòng chọn lại.", 409);
    await secureStorage.setSchool(JSON.stringify(verified));
    configureTenantApiUrl(`${verified.portalUrl}/api/v1`);
    setSchool(verified);
  }, []);

  useEffect(() => {
    configureApiSession(
      accessToken,
      portal
        ? async () => {
            const activeRevision = revision.current;
            const session = await authApi.refresh(
              portal,
              await secureStorage.getRefreshToken(),
            );
            if (revision.current !== activeRevision)
              throw new ApiError("Phiên đăng nhập đã thay đổi.", 401);
            await saveTokens(session);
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
    let cancelled = false;
    const activeRevision = ++revision.current;
    const current = () => !cancelled && revision.current === activeRevision;
    async function restoreSession() {
      setIsRestoring(true);
      setRestoreError(null);
      try {
        const [rawSchool, savedToken, savedPortal] = await Promise.all([
          secureStorage.getSchool(),
          secureStorage.getAccessToken(),
          secureStorage.getPortal(),
        ]);
        if (!current()) return;
        const savedSchool = readSavedSchool(rawSchool);
        if (!savedSchool) {
          // Legacy credentials have no tenant binding and cannot be reused.
          await changeSchool();
          return;
        }
        const verified = await schoolApi.verify(savedSchool);
        if (!current()) return;
        configureTenantApiUrl(`${verified.portalUrl}/api/v1`);
        setSchool(verified);
        if (!savedToken) return;
        if (savedPortal !== "student")
          throw new ApiError("Ứng dụng chỉ dành cho học sinh.", 403);
        let restoredToken = savedToken;
        let savedUser: User;
        try {
          savedUser = await authApi.getCurrentUser(restoredToken);
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 401) throw error;
          const refreshed = await authApi.refresh(
            savedPortal,
            await secureStorage.getRefreshToken(),
          );
          if (!current()) return;
          await saveTokens(refreshed);
          restoredToken = refreshed.accessToken;
          savedUser = await authApi.getCurrentUser(restoredToken);
        }
        if (!current()) return;
        setAccessToken(restoredToken);
        setPortal(savedPortal);
        setUser(savedUser);
      } catch (error) {
        if (!current()) return;
        if (error instanceof ApiError && [401, 403].includes(error.status))
          await clearSession();
        else if (error instanceof ApiError && [404, 409].includes(error.status))
          await changeSchool();
        else
          setRestoreError(
            error instanceof Error
              ? error.message
              : "Không thể kết nối đến trường. Vui lòng thử lại.",
          );
      } finally {
        if (!cancelled) setIsRestoring(false);
      }
    }
    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, [restoreAttempt, clearSession, changeSchool]);

  const retryRestore = useCallback(
    () => setRestoreAttempt((value) => value + 1),
    [],
  );

  const login = useCallback(
    async (payload: LoginPayload) => {
      if (!school)
        throw new ApiError("Vui lòng chọn trường trước khi đăng nhập.", 400);
      const activeRevision = ++revision.current;
      setIsSubmitting(true);
      try {
        // Recheck registration/status before submitting any credentials.
        await schoolApi.verify(school);
        if (revision.current !== activeRevision)
          throw new ApiError("Trường đã thay đổi.", 409);
        const session = await authApi.login(payload);
        if (revision.current !== activeRevision)
          throw new ApiError("Phiên đăng nhập đã thay đổi.", 401);
        await saveTokens(session);
        await secureStorage.setPortal("student");
        setAccessToken(session.accessToken);
        setPortal("student");
        setUser(session.user);
      } finally {
        setIsSubmitting(false);
      }
    },
    [school],
  );

  const logout = useCallback(async () => {
    try {
      if (accessToken && portal) await authApi.logout(portal, accessToken);
    } catch {
      /* Clear this device's credentials when the server cannot be reached. */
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
      school,
      isRestoring,
      restoreError,
      retryRestore,
      isSubmitting,
      selectSchool,
      changeSchool,
      login,
      logout,
      logoutAll,
      updateUser: setUser,
      clearSession,
    }),
    [
      user,
      accessToken,
      portal,
      school,
      isRestoring,
      restoreError,
      retryRestore,
      isSubmitting,
      selectSchool,
      changeSchool,
      login,
      logout,
      logoutAll,
      clearSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
