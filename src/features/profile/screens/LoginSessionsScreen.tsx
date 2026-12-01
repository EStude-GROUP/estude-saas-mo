import { Alert } from "@/lib/alert";
import { AppText as Text } from "@/components/ui/Typography";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { authApi } from "@/features/auth/api/auth-api";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import {
  StudentPage,
  ErrorNotice,
  DataState,
  LabelValue,
  dateLabel,
} from "@/features/student/components/StudentUI";

export function LoginSessionsScreen({ onBack }: { onBack: () => void }) {
  const { accessToken, portal, clearSession, logoutAll } = useAuth();
  const sessions = useAsyncData(
    () => (accessToken ? authApi.sessions(accessToken) : Promise.resolve([])),
    [accessToken],
  );
  const action = useAsyncAction();
  if (!accessToken || !portal) return null;

  function confirmAll() {
    Alert.alert("Đăng xuất mọi thiết bị?", "Phiên hiện tại cũng sẽ kết thúc.", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Đăng xuất tất cả",
        style: "destructive",
        onPress: () => void action.run(logoutAll),
      },
    ]);
  }

  return (
    <StudentPage
      title="Thiết bị đăng nhập"
      subtitle="Xem và quản lý các phiên đăng nhập của bạn."
      onBack={onBack}
      refreshing={sessions.isLoading}
      onRefresh={() => void sessions.reload()}
    >
      <ErrorNotice message={action.error} />
      <DataState state={sessions} empty={!sessions.data?.length}>
        {sessions.data?.map((session) => (
          <AppCard key={session.id} className="p-4">
            <Text variant="label" className="font-bold text-ink">
              {session.current ? "Thiết bị này" : "Phiên đăng nhập"}
            </Text>
            <Text selectable variant="label" className="font-normal mt-2 text-muted">
              {session.userAgent ?? "Không rõ thiết bị"}
            </Text>
            <LabelValue
              label="Địa chỉ IP"
              value={session.ipAddress ?? "Không rõ"}
            />
            <LabelValue label="Đăng nhập lúc" value={dateLabel(session.createdAt)} />
            <LabelValue label="Hết hạn" value={dateLabel(session.expiresAt)} />
            <AppButton
              label="Kết thúc phiên"
              variant="secondary"
              className="mt-3"
              disabled={action.busy}
              onPress={() =>
                Alert.alert(
                  "Kết thúc phiên đăng nhập?",
                  session.current
                    ? "Bạn sẽ cần đăng nhập lại trên thiết bị này."
                    : "Thiết bị đó sẽ cần đăng nhập lại.",
                  [
                    { text: "Hủy", style: "cancel" },
                    {
                      text: "Kết thúc phiên",
                      style: "destructive",
                      onPress: () =>
                        void action.run(async () => {
                          await authApi.revokeSession(portal, accessToken, session.id);
                          if (session.current) await clearSession();
                          else await sessions.refresh();
                        }),
                    },
                  ],
                )
              }
            />
          </AppCard>
        ))}
      </DataState>
      <AppButton
        label="Đăng xuất tất cả thiết bị"
        variant="secondary"
        disabled={action.busy}
        onPress={confirmAll}
      />
    </StudentPage>
  );
}
