import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { AccountSecurityForm } from "./AccountSecurityForm";

export function FirstLoginSetupModal() {
  const { logout, clearSession } = useAuth();
  return (
    <Screen>
      <Modal transparent visible animationType="fade" onRequestClose={() => {}}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            className="flex-1 bg-black/40"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              padding: 20,
              paddingVertical: 40,
            }}
          >
            <View className="w-full max-w-lg self-center rounded-3xl bg-white p-5">
              <Text
                accessibilityRole="header"
                variant="title"
                className="text-center text-brand-600"
              >
                Thiết lập tài khoản lần đầu
              </Text>
              <Text variant="label" className="font-normal mt-3 text-muted">
                Đổi mật khẩu mặc định và xác thực email khôi phục trước khi bắt
                đầu học.
              </Text>
              <AccountSecurityForm
                firstLogin
                onComplete={() => void clearSession()}
              />
              <AppButton
                className="mt-3"
                label="Đăng xuất"
                variant="ghost"
                onPress={() => void logout()}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}
