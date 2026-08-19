import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, View } from "react-native";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/api-client";

export function LoginScreen() {
  const { login, isSubmitting } = useAuth();
  const [accountName, setAccountName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    if (!accountName.trim() || !password) {
      setError("Vui lòng nhập tài khoản và mật khẩu.");
      return;
    }

    setError(null);
    try {
      await login({ accountName: accountName.trim(), password });
    } catch (caughtError) {
      setError(
        caughtError instanceof ApiError
          ? caughtError.message
          : "Đã xảy ra lỗi. Vui lòng thử lại.",
      );
    }
  }

  return (
    <Screen className="justify-between px-5 pb-8 pt-6">
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: "padding", android: undefined })}
        className="flex-1 justify-between"
      >
        <View>
          <BrandLogo />

          <View className="mt-14">
            <View className="size-16 items-center justify-center rounded-3xl bg-brand-100">
              <Text className="text-3xl">👋</Text>
            </View>
            <Text className="mt-6 text-3xl font-extrabold tracking-tight text-ink">Chào mừng trở lại!</Text>
            <Text className="mt-3 text-base leading-6 text-muted">
              Đăng nhập để tiếp tục việc dạy và học cùng EStude.
            </Text>
          </View>

          <View className="mt-10 gap-5">
            <AppTextField
              label="Tài khoản"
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
              <View className="rounded-2xl bg-red-50 px-4 py-3">
                <Text className="text-sm leading-5 text-red-700">{error}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View className="gap-5">
          <AppButton label="Đăng nhập" loading={isSubmitting} onPress={handleLogin} />
          <Text className="text-center text-xs leading-5 text-muted">
            Bằng việc đăng nhập, bạn đồng ý với quy định sử dụng của EStude.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
