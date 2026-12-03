import { Alert } from "@/lib/alert";
import { toast } from "@/lib/toast";
import { Pressable, View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import * as DocumentPicker from "expo-document-picker";
import { AppText as Text } from "@/components/ui/Typography";
import { Screen } from "@/components/layout/Screen";
import { Avatar } from "@/components/ui/Avatar";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import { authApi } from "@/features/auth/api/auth-api";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import {
  ErrorNotice,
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
  const { user, accessToken, logout, updateUser } = useAuth();
  const { primary } = useSchoolTheme();
  const action = useAsyncAction();
  if (!user || !accessToken) return null;

  async function changeAvatar() {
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
      toast.success("Đã cập nhật ảnh đại diện");
    });
  }

  function confirmRemoveAvatar() {
    Alert.alert("Xóa ảnh đại diện?", "Bạn có thể tải ảnh mới sau.", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa ảnh",
        style: "destructive",
        onPress: () =>
          void action.run(async () => {
            updateUser(await authApi.removeAvatar(accessToken!));
            toast.success("Đã xóa ảnh đại diện");
          }),
      },
    ]);
  }

  const className = user.assignedClass?.name ?? user.grade ?? null;
  const address =
    [user.specificAddress, user.wardCommune, user.provinceCity].filter(Boolean).join(", ") ||
    null;

  return (
    <Screen
      scrollable
      className="pb-32 pt-4"
      scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}
    >
      {/* School-colour hero with the avatar, matching the home screen. */}
      <View className="-mx-5 -mt-4 overflow-hidden rounded-b-[32px] bg-brand-700 px-5 pb-20 pt-5">
        <View
          pointerEvents="none"
          className="absolute -right-14 -top-20 size-56 rounded-full bg-brand-500"
        />
        <View
          pointerEvents="none"
          className="absolute -bottom-12 -left-10 size-32 rounded-full bg-brand-600"
        />
        <View className="w-full max-w-3xl self-center">
          <View className="flex-row items-center justify-between">
            {onBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Quay lại"
                hitSlop={8}
                onPress={onBack}
                className="flex-row items-center gap-1.5 rounded-full border border-white/25 bg-white/15 py-2 pl-3 pr-4 active:bg-white/25"
              >
                <Icon name="arrow-left" size={18} color={colors.white} />
                <Text variant="label" className="text-white">
                  Quay lại
                </Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mở menu"
              onPress={onOpenMenu}
              className="size-11 items-center justify-center rounded-2xl border border-white/25 bg-white/15 active:bg-white/25"
            >
              <Icon name="menu" size={20} color={colors.white} />
            </Pressable>
          </View>

          <View className="mt-4 items-center">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đổi ảnh đại diện"
              disabled={action.busy}
              onPress={() => void changeAvatar()}
            >
              <View className="rounded-full bg-white/25 p-1">
                <Avatar
                  name={user.fullName}
                  imageUrl={user.avatarUrl}
                  size="xl"
                />
              </View>
              <View className="absolute bottom-0 right-0 size-9 items-center justify-center rounded-full border-2 border-white bg-white shadow-sm">
                <Icon name="camera" size={16} color={primary} />
              </View>
            </Pressable>
            <Text
              variant="title"
              className="mt-4 text-center text-white"
              numberOfLines={2}
            >
              {user.fullName}
            </Text>
            <Text variant="label" className="mt-1 font-medium text-white/80">
              @{user.accountName}
            </Text>
            {user.avatarUrl ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                disabled={action.busy}
                onPress={confirmRemoveAvatar}
                className="mt-2 py-1"
              >
                <Text
                  variant="caption"
                  className="font-semibold text-white/80 underline"
                >
                  Xóa ảnh đại diện
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <View className="w-full max-w-3xl self-center">
        <View className="-mt-12 rounded-3xl border border-line bg-white px-5 pb-2 pt-4 shadow-lg">
          <View className="flex-row items-center justify-between">
            <Text variant="heading" className="text-ink">
              Thông tin cá nhân
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chỉnh sửa thông tin"
              hitSlop={8}
              disabled={action.busy}
              onPress={onEditProfile}
              className="flex-row items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5"
            >
              <Icon name="edit-2" size={14} color={primary} />
              <Text variant="caption" className="font-semibold text-brand-700">
                Chỉnh sửa
              </Text>
            </Pressable>
          </View>
          <InfoRow icon="users" label="Lớp" value={className} />
          <InfoRow
            icon="calendar"
            label="Ngày sinh"
            value={user.birthday ? dateLabel(user.birthday) : null}
          />
          <InfoRow icon="mail" label="Email" value={user.email || null} />
          <InfoRow
            icon="phone"
            label="Số điện thoại"
            value={user.phoneNumber || null}
          />
          <InfoRow icon="map-pin" label="Địa chỉ" value={address} last />
        </View>

        <ErrorNotice message={action.error} />

        <Text
          variant="caption"
          className="mb-2 ml-1 mt-6 font-semibold uppercase tracking-wide text-muted"
        >
          Bảo mật
        </Text>
        <View className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
          <MenuRow
            icon="lock"
            label="Đổi mật khẩu"
            disabled={action.busy}
            onPress={onChangePassword}
          />
          <MenuRow
            icon="smartphone"
            label="Thiết bị đăng nhập"
            disabled={action.busy}
            onPress={onOpenSessions}
            divider
          />
        </View>

        <View className="mt-4 overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
          <MenuRow
            icon="log-out"
            label="Đăng xuất"
            danger
            disabled={action.busy}
            onPress={() => void logout()}
          />
        </View>
      </View>
    </Screen>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: IconName;
  label: string;
  value: string | null;
  last?: boolean;
}) {
  return (
    <View
      className={`flex-row items-center gap-3 py-3 ${last ? "" : "border-b border-line"}`}
    >
      <View className="size-9 items-center justify-center rounded-xl bg-slate-100">
        <Icon name={icon} size={16} color={colors.muted} />
      </View>
      <View className="flex-1">
        <Text variant="caption" className="text-muted">
          {label}
        </Text>
        <Text
          variant="body"
          className={value ? "font-semibold text-ink" : "text-subtle"}
        >
          {value ?? "Chưa cập nhật"}
        </Text>
      </View>
    </View>
  );
}

function MenuRow({
  icon,
  label,
  onPress,
  disabled,
  danger = false,
  divider = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  divider?: boolean;
}) {
  const { primary } = useSchoolTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      className={`flex-row items-center gap-3 px-4 py-3.5 active:bg-slate-50 ${divider ? "border-t border-line" : ""} ${disabled ? "opacity-60" : ""}`}
    >
      <View
        className={`size-9 items-center justify-center rounded-xl ${danger ? "bg-red-50" : "bg-brand-50"}`}
      >
        <Icon
          name={icon}
          size={17}
          color={danger ? colors.danger : primary}
        />
      </View>
      <Text
        variant="body"
        className={`flex-1 font-semibold ${danger ? "text-red-600" : "text-ink"}`}
      >
        {label}
      </Text>
      {danger ? null : (
        <Icon name="chevron-right" size={18} color={colors.subtle} />
      )}
    </Pressable>
  );
}
