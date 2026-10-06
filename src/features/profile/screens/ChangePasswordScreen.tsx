import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Screen } from "@/components/layout/Screen";
import { AppText as Text } from "@/components/ui/Typography";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { authApi } from "@/features/auth/api/auth-api";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ErrorNotice } from "@/features/student/components/StudentUI";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { passwordError } from "@/lib/account-validation";
import { Alert } from "@/lib/alert";
import { colors } from "@/theme/colors";

export function ChangePasswordScreen({ onBack }: { onBack: () => void }) {
  const { accessToken, portal, clearSession } = useAuth();
  const action = useAsyncAction();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const validationError = passwordError(newPassword, confirmation);
  if (!accessToken || !portal) return null;
  function save() {
    void action.run(async () => {
      if (!currentPassword) throw new Error("Nhập mật khẩu hiện tại.");
      if (validationError) throw new Error(validationError);
      await authApi.changePassword(portal!, accessToken!, {
        currentPassword,
        newPassword,
        confirmNewPassword: confirmation,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      Alert.alert(
        "Đã đổi mật khẩu",
        "Hãy đăng nhập lại bằng mật khẩu mới. Các phiên cũ đã được kết thúc.",
      );
      await clearSession();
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
          <Feather name="arrow-left" size={18} color={colors.ink} />
          <Text className="font-bold text-ink">Quay lại</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          className="text-2xl font-extrabold text-ink"
        >
          Đổi mật khẩu
        </Text>
        <Text className="mt-2 text-sm leading-6 text-muted">
          Sau khi đổi mật khẩu, bạn sẽ cần đăng nhập lại trên các thiết bị.
        </Text>
        <View className="mt-6 gap-5">
          <ErrorNotice message={action.error} />
          <AppTextField
            label="Mật khẩu hiện tại"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            editable={!action.busy}
            maxLength={128}
          />
          <AppTextField
            label="Mật khẩu mới"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            editable={!action.busy}
            maxLength={128}
          />
          <Text className="-mt-3 text-xs leading-5 text-muted">
            Từ 8–128 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt, không
            chứa khoảng trắng.
          </Text>
          <AppTextField
            label="Nhập lại mật khẩu mới"
            value={confirmation}
            onChangeText={setConfirmation}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            editable={!action.busy}
            maxLength={128}
          />
          <AppButton
            label="Lưu mật khẩu mới"
            loading={action.busy}
            disabled={!currentPassword || Boolean(validationError)}
            onPress={save}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
