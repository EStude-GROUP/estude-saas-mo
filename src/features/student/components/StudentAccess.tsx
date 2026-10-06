import { createContext, useContext, useEffect, type ReactNode } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { apiRequest } from "@/lib/api-client";
import { Screen } from "@/components/layout/Screen";
import { ScreenState } from "@/components/ui/ScreenState";
const AccessContext = createContext<{
  permissions: string[];
  isLoading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}>({ permissions: [], isLoading: true, error: null, reload: async () => {} });
export function StudentAccessProvider({ children }: { children: ReactNode }) {
  const { user, accessToken } = useAuth();
  const state = useAsyncData(
    () =>
      user?.role === "STUDENT" && !user.requiresFirstLoginSetup && accessToken
        ? apiRequest<{ permissions: string[] }>("/permissions/me", {
            accessToken,
          })
        : Promise.resolve({ permissions: [] }),
    [accessToken, user?.id, user?.requiresFirstLoginSetup],
  );
  useEffect(() => {
    if (user?.role !== "STUDENT" || user.requiresFirstLoginSetup) return;
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void state.refresh();
    }, 30_000);
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") void state.refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [user?.role, user?.requiresFirstLoginSetup, state.refresh]);
  return (
    <AccessContext.Provider
      value={{
        permissions: state.data?.permissions ?? [],
        isLoading: state.isLoading,
        error: state.error,
        reload: state.reload,
      }}
    >
      {children}
    </AccessContext.Provider>
  );
}
export function studentScreenPermission(screen: string): string | null {
  if (["profile", "login"].includes(screen)) return null;
  if (screen === "activity") return "notifications.read";
  if (
    [
      "home",
      "calendar",
      "courses",
      "course",
      "exams",
      "exam",
      "attempt",
      "grades",
      "assignments",
      "assignment",
      "chat",
    ].includes(screen)
  )
    return "learning.read";
  return "study.read";
}
export function StudentAccess({
  screen,
  children,
}: {
  screen: string;
  children: ReactNode;
}) {
  const { user } = useAuth();
  const state = useContext(AccessContext);
  const permission = studentScreenPermission(screen);
  if (user?.role !== "STUDENT" || !permission) return <>{children}</>;
  if (state.isLoading && !state.permissions.length)
    return (
      <Screen>
        <ScreenState loading />
      </Screen>
    );
  if (state.error)
    return (
      <Screen>
        <ScreenState
          title="Chưa tải được quyền truy cập"
          message={state.error}
          onRetry={() => void state.reload()}
        />
      </Screen>
    );
  if (!state.permissions.includes(permission))
    return (
      <Screen>
        <ScreenState
          icon="lock"
          title="Tính năng chưa được cấp quyền"
          message="Liên hệ quản trị viên của trường để được hỗ trợ."
          onRetry={() => void state.reload()}
        />
      </Screen>
    );
  return <>{children}</>;
}

export function useStudentAccess() {
  const state = useContext(AccessContext);
  return {
    ...state,
    can: (permission: string) => state.permissions.includes(permission),
  };
}
