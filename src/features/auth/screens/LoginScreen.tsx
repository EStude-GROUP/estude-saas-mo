import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppText as Text } from "@/components/ui/Typography";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/api-client";
import { colors } from "@/theme/colors";

export function LoginScreen() {
  const { login, isSubmitting } = useAuth();
  const [mode, setMode] = useState<"login" | "recovery">("login");
  const [accountName, setAccountName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    if (!accountName.trim() || !password) {
      setError("Vui lòng nhập đầy đủ tài khoản và mật khẩu.");
      return;
    }
    if (isSubmitting) return;
    setError(null);
    try {
      await login({ accountName: accountName.trim(), password });
    } catch (caughtError) {
      setError(
        caughtError instanceof ApiError
          ? caughtError.message
          : "Không thể đăng nhập. Vui lòng thử lại.",
      );
    }
  }

  if (mode === "recovery")
    return (
      <Screen scrollable className="px-6 pb-10 pt-6">
        <AppButton
          label="← Đăng nhập"
          variant="ghost"
          onPress={() => setMode("login")}
        />
        <Text className="mt-8 text-3xl font-bold text-ink">Quên mật khẩu</Text>
        <Text className="mt-4 text-base leading-7 text-muted">
          Liên hệ giáo viên hoặc quản trị viên của trường để được đặt lại mật
          khẩu tài khoản EStude. Hệ thống hiện chưa hỗ trợ tự khôi phục mật khẩu
          qua email.
        </Text>
      </Screen>
    );
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Screen>
        <View
          pointerEvents="none"
          className="absolute left-0 right-0 top-0 z-10 flex-row items-center justify-between gap-4 bg-canvas px-5 py-6"
        >
          <BrandLogo />
          <Text className="shrink text-right text-xs font-bold uppercase tracking-[1.5px] text-brand-600">
            Dành cho học sinh
          </Text>
        </View>
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingHorizontal: 20,
            paddingTop: 96,
            paddingBottom: 96,
          }}
        >
          <View>
            <View>
              <Text
                accessibilityRole="header"
                className="text-center text-[32px] font-extrabold leading-10 tracking-tight text-brand-600"
              >
                Đăng nhập EStude
              </Text>
            </View>

            <View className="mt-8 gap-4">
              <AppTextField
                label="Tài khoản"
                accessibilityLabel="Tài khoản"
                autoComplete="username"
                editable={!isSubmitting}
                icon="user"
                value={accountName}
                onChangeText={setAccountName}
                placeholder="Nhập tên tài khoản"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
              />
              <AppTextField
                label="Mật khẩu"
                accessibilityLabel="Mật khẩu"
                autoComplete="current-password"
                editable={!isSubmitting}
                icon="lock"
                value={password}
                onChangeText={setPassword}
                placeholder="Nhập mật khẩu"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={handleLogin}
              />
              {error ? (
                <View className="flex-row gap-3 rounded-2xl bg-red-50 px-4 py-3">
                  <Feather
                    name="alert-circle"
                    size={18}
                    color={colors.danger}
                  />
                  <Text
                    accessibilityRole="alert"
                    className="flex-1 text-sm leading-5 text-red-700"
                  >
                    {error}
                  </Text>
                </View>
              ) : null}
            </View>

            <AppButton
              label="Đăng nhập"
              loading={isSubmitting}
              onPress={handleLogin}
              className="mt-8"
            />
            <AppButton
              label="Quên mật khẩu?"
              variant="ghost"
              onPress={() => setMode("recovery")}
              disabled={isSubmitting}
              className="mt-2"
            />
          </View>
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}
