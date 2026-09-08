import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppText as Text } from "@/components/ui/Typography";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/api-client";
import { colors } from "@/theme/colors";
import type { AuthPortal } from "@/types/auth";

const portals: Array<{ id: AuthPortal; label: string; caption: string; icon: keyof typeof Feather.glyphMap }> = [
  { id: "student", label: "Học sinh", caption: "Lịch học và bài tập", icon: "book-open" },
  { id: "teacher", label: "Giáo viên", caption: "Lớp dạy và chấm bài", icon: "edit-3" },
  { id: "parent", label: "Phụ huynh", caption: "Theo dõi việc học", icon: "heart" },
  { id: "admin", label: "Quản trị", caption: "Vận hành hệ thống", icon: "settings" },
];

export function LoginScreen() {
  const { login, isSubmitting } = useAuth();
  const [portal, setPortal] = useState<AuthPortal>("student");
  const [accountName, setAccountName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    if (!accountName.trim() || !password) {
      setError("Vui lòng nhập đầy đủ tài khoản và mật khẩu.");
      return;
    }
    setError(null);
    try {
      await login(portal, { accountName: accountName.trim(), password });
    } catch (caughtError) {
      setError(caughtError instanceof ApiError ? caughtError.message : "Không thể đăng nhập. Vui lòng thử lại.");
    }
  }

  return (
    <Screen scrollable className="px-6 pb-10 pt-5" scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })}>
        <View className="flex-row items-center justify-between">
          <BrandLogo />
          <View className="h-2 w-2 rounded-full bg-emerald-500" />
        </View>

        <View className="mt-10">
          <Text className="text-[32px] font-extrabold leading-10 tracking-tight text-ink">Chào bạn,</Text>
          <Text className="text-[32px] font-extrabold leading-10 tracking-tight text-ink">mình cùng bắt đầu nhé.</Text>
          <Text className="mt-4 max-w-[320px] text-base leading-6 text-muted">
            Chọn không gian phù hợp để EStude sắp xếp những điều quan trọng nhất cho bạn.
          </Text>
        </View>

        <Text className="mt-8 text-sm font-bold uppercase tracking-[1.5px] text-subtle">Bạn là</Text>
        <View className="mt-3 flex-row flex-wrap gap-3">
          {portals.map((item) => {
            const selected = item.id === portal;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setPortal(item.id)}
                className={`w-[47.5%] rounded-3xl bg-white p-4 shadow-sm ${selected ? "shadow-md" : ""}`}
                style={selected ? { borderLeftColor: colors.brand[500], borderLeftWidth: 3 } : undefined}
              >
                <Feather name={item.icon} size={19} color={selected ? colors.brand[600] : colors.muted} />
                <Text className={`mt-3 text-base font-bold ${selected ? "text-ink" : "text-muted"}`}>{item.label}</Text>
                <Text className="mt-1 text-xs leading-4 text-subtle">{item.caption}</Text>
              </Pressable>
            );
          })}
        </View>

        <View className="mt-8 gap-4">
          <AppTextField label="Tài khoản" icon="user" value={accountName} onChangeText={setAccountName} placeholder="Nhập tên tài khoản" autoCapitalize="none" autoCorrect={false} returnKeyType="next" />
          <AppTextField label="Mật khẩu" icon="lock" value={password} onChangeText={setPassword} placeholder="Nhập mật khẩu" secureTextEntry autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={handleLogin} />
          {error ? (
            <View className="flex-row gap-3 rounded-2xl bg-red-50 px-4 py-3">
              <Feather name="alert-circle" size={18} color={colors.danger} />
              <Text className="flex-1 text-sm leading-5 text-red-700">{error}</Text>
            </View>
          ) : null}
        </View>

        <AppButton label="Đăng nhập" loading={isSubmitting} onPress={handleLogin} className="mt-8" />
        <Text className="mt-4 text-center text-sm leading-5 text-subtle">Phiên đăng nhập được bảo vệ an toàn trên thiết bị của bạn.</Text>
      </KeyboardAvoidingView>
    </Screen>
  );
}
