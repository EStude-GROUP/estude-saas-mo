import { Alert } from "@/lib/alert";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { AppText as Text } from "@/components/ui/Typography";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { Avatar } from "@/components/ui/Avatar";
import { authApi } from "@/features/auth/api/auth-api";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import {
  ErrorNotice,
  LabelValue,
  dateLabel,
} from "@/features/student/components/StudentUI";
import { documentFormData } from "@/lib/files";
import { colors } from "@/theme/colors";

export function ProfileScreen({
  onOpenMenu,
  onChangePassword,
  onEditProfile,
  onOpenSessions,
  onBack,
}: {
  onOpenMenu: () => void;
  onChangePassword: () => void;
  onEditProfile: () => void;
  onOpenSessions: () => void;
  onBack?: () => void;
}) {
  const {
    user,
    accessToken,
    logout,
    updateUser,
  } = useAuth();
  const action = useAsyncAction();
  const [message, setMessage] = useState("");
  if (!user || !accessToken) return null;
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
  return (
    <Screen
      scrollable
      className="pb-32 pt-4"
      scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}
    >
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={onBack} className="mb-4 min-h-11 flex-row items-center gap-2 self-start rounded-full bg-white px-4">
          <Feather name="arrow-left" size={18} color={colors.ink} />
          <Text className="font-bold text-ink">Quay lại</Text>
        </Pressable>
      ) : null}
      <View className="mt-6 items-center">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mở menu"
          onPress={onOpenMenu}
          className="absolute right-0 top-0 size-11 items-center justify-center rounded-2xl bg-white shadow-sm"
        >
          <Feather name="menu" size={20} color={colors.ink} />
        </Pressable>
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
        <AppButton
          label="Thiết bị đăng nhập"
          variant="secondary"
          disabled={action.busy}
          onPress={onOpenSessions}
        />
      </AppCard>
      <View className="mt-6 gap-3">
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
