import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/layout/Screen";
import { AppText as Text } from "@/components/ui/Typography";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { authApi } from "@/features/auth/api/auth-api";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ErrorNotice } from "@/features/student/components/StudentUI";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { toast } from "@/lib/toast";
import { colors } from "@/theme/colors";

export function EditProfileScreen({ onBack }: { onBack: () => void }) {
  const { user, accessToken, updateUser } = useAuth();
  const action = useAsyncAction();
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phoneNumber ?? "");
  const changed =
    email.trim() !== (user?.email ?? "") ||
    phone.trim() !== (user?.phoneNumber ?? "");
  if (!user || !accessToken) return null;
  function save() {
    void action.run(async () => {
      if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
        throw new Error("Email không hợp lệ.");
      const updated = await authApi.updateProfile(accessToken!, {
        email: email.trim() || null,
        phoneNumber: phone.trim() || null,
      });
      updateUser(updated);
      onBack();
      toast.success(
        "Đã lưu thông tin",
        "Thông tin liên hệ của bạn đã được cập nhật.",
      );
    });
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Screen
        scrollable
        className="pt-4 pb-10"
        scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại Cá nhân"
          disabled={action.busy}
          onPress={onBack}
          className="mb-6 min-h-11 flex-row items-center gap-2 self-start rounded-full bg-white px-4"
        >
          <Icon name="arrow-left" size={18} color={colors.ink} />
          <Text variant="label" className="font-bold text-ink">Quay lại</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          variant="title" className="font-extrabold text-ink"
        >
          Chỉnh sửa thông tin
        </Text>
        <Text variant="label" className="font-normal mt-2 text-muted">
          Cập nhật email và số điện thoại liên hệ của bạn.
        </Text>
        <View className="mt-6 gap-5">
          <ErrorNotice message={action.error} />
          <AppTextField
            label="Email"
            accessibilityLabel="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            editable={!action.busy}
          />
          <AppTextField
            label="Số điện thoại"
            accessibilityLabel="Số điện thoại"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            editable={!action.busy}
          />
          <AppButton
            label="Lưu thông tin"
            loading={action.busy}
            disabled={!changed}
            onPress={save}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
