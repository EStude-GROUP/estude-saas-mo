import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useStudentAccess } from "@/features/student/components/StudentAccess";
import { useAsyncData } from "@/hooks/useAsyncData";
import { learningApi } from "@/features/learning/api/learning-api";
import type { PortalNotification } from "@/types/learning";
import type {
  StudentNavigate,
  StudentRoute,
} from "@/navigation/student-routes";
import { notificationRoute } from "../notification-view";

type Feed = {
  data: PortalNotification[];
  unreadCount: number;
  error: string | null;
  isLoading: boolean;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
  open: (
    item: PortalNotification,
    navigate?: StudentNavigate,
    fallback?: StudentRoute,
  ) => Promise<void>;
};
const Context = createContext<Feed | null>(null);
export function StudentNotificationsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { user, accessToken } = useAuth();
  const access = useStudentAccess();
  const enabled =
    user?.role === "STUDENT" &&
    !user.requiresFirstLoginSetup &&
    Boolean(accessToken) &&
    !access.error &&
    access.can("notifications.read");
  const currentSession = useRef({ userId: user?.id, enabled });
  currentSession.current = { userId: user?.id, enabled };
  const state = useAsyncData(
    async () => ({
      owner: user?.id,
      items: enabled ? await learningApi.getNotifications(accessToken!) : [],
    }),
    [user?.id, accessToken, enabled],
  );
  const [read, setRead] = useState<Record<string, string>>({});
  const data =
    enabled && state.data?.owner === user?.id
      ? state.data.items.map((item) => ({
          ...item,
          readAt: item.readAt ?? read[`${user?.id}:${item.id}`] ?? null,
        }))
      : [];
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void state.refresh();
    }, 60_000);
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") void state.refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [enabled, state.refresh]);
  async function open(
    item: PortalNotification,
    navigate?: StudentNavigate,
    fallback?: StudentRoute,
  ) {
    if (!enabled) return;
    const owner = user!.id;
    if (!item.readAt) {
      await learningApi.markNotificationRead(accessToken!, item.id);
      if (
        !currentSession.current.enabled ||
        currentSession.current.userId !== owner
      )
        return;
      setRead((current) => ({
        ...current,
        [`${user!.id}:${item.id}`]: new Date().toISOString(),
      }));
      void state.refresh();
    }
    if (
      !currentSession.current.enabled ||
      currentSession.current.userId !== owner
    )
      return;
    const route = notificationRoute(item) ?? fallback;
    if (route) navigate?.(route);
  }
  return (
    <Context.Provider
      value={{
        data,
        unreadCount: data.filter((item) => !item.readAt).length,
        error: enabled ? state.error : null,
        isLoading: enabled && state.isLoading,
        reload: state.reload,
        refresh: state.refresh,
        open,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useStudentNotifications() {
  const value = useContext(Context);
  if (!value) throw new Error("StudentNotificationsProvider is missing");
  return value;
}
