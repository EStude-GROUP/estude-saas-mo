import { Alert } from "@/lib/alert";
import { useState } from "react";
import { View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { AppText as Text } from "@/components/ui/Typography";
import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { Avatar } from "@/components/ui/Avatar";
import { authApi } from "@/features/auth/api/auth-api";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import {
  ErrorNotice,
  DataState,
  LabelValue,
  dateLabel,
} from "@/features/student/components/StudentUI";
import { documentFormData } from "@/lib/files";

export function ProfileScreen({
  onOpenMenu,
  onChangePassword,
  onEditProfile,
}: {
  onOpenMenu: () => void;
  onChangePassword: () => void;
  onEditProfile: () => void;
}) {
  const {
    user,
    accessToken,
    portal,
    logout,
    logoutAll,
    updateUser,
    clearSession,
  } = useAuth();
  const sessions = useAsyncData(
    () => (accessToken ? authApi.sessions(accessToken) : Promise.resolve([])),
    [accessToken],
  );
  const action = useAsyncAction();
  const [message, setMessage] = useState("");
  if (!user || !accessToken || !portal) return null;
  async function avatar() {
    await action.run(async () => {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/webp"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const file = result.assets[0];
      if (!file.size || file.size > 2 * 1024 * 1024)
        throw new Error("Ảnh phải có dung lượng tối đa 2 MB.");
      updateUser(
        await authApi.updateAvatar(accessToken!, await documentFormData(file)),
      );
      setMessage("Đã cập nhật ảnh đại diện.");
    });
  }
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
    <Screen
      scrollable
      className="pb-32 pt-4"
      scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}
    >
      <AppHeader
        eyebrow="Hồ sơ và bảo mật"
        title="Cá nhân"
        onMenu={onOpenMenu}
      />
      <View className="mt-6 items-center">
        <Avatar name={user.fullName} imageUrl={user.avatarUrl} size="lg" />
        <Text className="mt-3 text-xl font-extrabold text-ink">
          {user.fullName}
        </Text>
        <Text className="mt-1 text-sm text-muted">@{user.accountName}</Text>
        <View className="mt-3 flex-row gap-2">
          <AppButton
            fullWidth={false}
            label="Đổi ảnh"
            variant="secondary"
            disabled={action.busy}
            onPress={() => void avatar()}
          />
          {user.avatarUrl ? (
            <AppButton
              fullWidth={false}
              label="Xóa ảnh"
              variant="ghost"
              disabled={action.busy}
              onPress={() =>
                Alert.alert(
                  "Xóa ảnh đại diện?",
                  "Bạn có thể tải ảnh mới sau.",
                  [
                    { text: "Hủy", style: "cancel" },
                    {
                      text: "Xóa ảnh",
                      style: "destructive",
                      onPress: () =>
                        void action.run(async () =>
                          updateUser(await authApi.removeAvatar(accessToken)),
                        ),
                    },
                  ],
                )
              }
            />
          ) : null}
        </View>
      </View>
      <ErrorNotice message={action.error} />
      {message ? (
        <Text
          accessibilityRole="alert"
          className="mt-4 rounded-2xl bg-emerald-50 p-4 text-emerald-700"
        >
          {message}
        </Text>
      ) : null}
      <AppCard className="mt-6 gap-4 p-5">
        <Text className="text-lg font-bold text-ink">Thông tin cá nhân</Text>
        <LabelValue
          label="Lớp"
          value={user.assignedClass?.name ?? user.grade ?? "Chưa cập nhật"}
        />
        <LabelValue
          label="Ngày sinh"
          value={user.birthday ? dateLabel(user.birthday) : "Chưa cập nhật"}
        />
        <LabelValue
          label="Địa chỉ"
          value={
            [user.specificAddress, user.provinceCity]
              .filter(Boolean)
              .join(", ") || "Chưa cập nhật"
          }
        />
        <LabelValue label="Email" value={user.email || "Chưa cập nhật"} />
        <LabelValue
          label="Số điện thoại"
          value={user.phoneNumber || "Chưa cập nhật"}
        />
        <AppButton
          label="Chỉnh sửa thông tin"
          variant="secondary"
          disabled={action.busy}
          onPress={onEditProfile}
        />
      </AppCard>
      <AppCard className="mt-5 gap-3 p-5">
        <Text className="text-lg font-bold text-ink">Bảo mật</Text>
        <AppButton
          label="Đổi mật khẩu"
          variant="secondary"
          disabled={action.busy}
          onPress={onChangePassword}
        />
      </AppCard>
      <View className="mt-6 gap-3">
        <Text className="text-lg font-bold text-ink">Thiết bị đăng nhập</Text>
        <DataState state={sessions} empty={!sessions.data?.length}>
          {sessions.data?.map((session) => (
            <AppCard key={session.id} className="p-4">
              <Text className="font-bold text-ink">
                {session.current ? "Thiết bị này" : "Phiên đăng nhập"}
              </Text>
              <Text selectable className="mt-2 text-sm text-muted">
                {session.userAgent ?? "Không rõ thiết bị"}
              </Text>
              <LabelValue
                label="Địa chỉ IP"
                value={session.ipAddress ?? "Không rõ"}
              />
              <LabelValue
                label="Đăng nhập lúc"
                value={dateLabel(session.createdAt)}
              />
              <LabelValue
                label="Hết hạn"
                value={dateLabel(session.expiresAt)}
              />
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
                            await authApi.revokeSession(
                              portal,
                              accessToken,
                              session.id,
                            );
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
        <AppButton
          label="Đăng xuất"
          variant="ghost"
          disabled={action.busy}
          onPress={() => void logout()}
        />
      </View>
    </Screen>
  );
}
