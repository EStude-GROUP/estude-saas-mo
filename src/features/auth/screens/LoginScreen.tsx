import { PasswordRecoveryScreen } from "./PasswordRecoveryScreen";
import { useEffect, useState } from "react";
import {
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  Pressable,
} from "react-native";
import { Icon } from "@/components/ui/Icon";
import { AppText as Text } from "@/components/ui/Typography";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { SchoolPicker } from "@/features/auth/components/SchoolPicker";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/api-client";
import { colors } from "@/theme/colors";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import type { School } from "@/types/school";

function ErrorNote({ message }: { message: string }) {
  return (
    <View className="flex-row gap-3 rounded-2xl bg-red-50 px-4 py-3">
      <Icon name="alert-circle" size={18} color={colors.danger} />
      <Text
        accessibilityRole="alert"
        variant="label"
        className="flex-1 font-normal text-red-700"
      >
        {message}
      </Text>
    </View>
  );
}

/** Single sign-in screen: choose the school, then enter the account. */
export function LoginScreen() {
  const { login, isSubmitting, school, selectSchool, changeSchool } =
    useAuth();
  const theme = useSchoolTheme();
  const [mode, setMode] = useState<"login" | "recovery">("login");
  const [pendingSchool, setPendingSchool] = useState<School | null>(null);
  const [schoolError, setSchoolError] = useState<string | null>(null);
  const [accountName, setAccountName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const shownSchool = pendingSchool ?? school;
  const ready = Boolean(school) && !pendingSchool;
  const coverUrl = school?.branding?.coverUrl;
  const showCover = Boolean(coverUrl) && coverUrl !== failedCover;

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (mode !== "recovery") return false;
        if (!isSubmitting) setMode("login");
        return true;
      },
    );
    return () => subscription.remove();
  }, [isSubmitting, mode]);

  async function handleSelectSchool(next: School) {
    if (pendingSchool || isSubmitting || next.id === school?.id) return;
    setPendingSchool(next);
    setSchoolError(null);
    setError(null);
    setPassword("");
    try {
      // Switching schools clears the previous tenant before verifying the new one.
      if (school) await changeSchool();
      await selectSchool(next);
    } catch (cause) {
      setSchoolError(
        cause instanceof Error
          ? cause.message
          : "Không thể kết nối đến trường đã chọn.",
      );
    } finally {
      setPendingSchool(null);
    }
  }

  async function handleLogin() {
    if (!ready) {
      setError("Vui lòng chọn trường trước khi đăng nhập.");
      return;
    }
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

  if (mode === "recovery" && school)
    return <PasswordRecoveryScreen onBack={() => setMode("login")} />;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Screen>
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
        >
          <View className="min-h-[280px] flex-1 overflow-hidden rounded-b-[36px] bg-brand-700 px-5 pb-20 pt-6">
            {showCover && coverUrl ? (
              <>
                <Image
                  source={{ uri: coverUrl }}
                  accessible={false}
                  resizeMode="cover"
                  onError={() => setFailedCover(coverUrl)}
                  style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
                />
                {/* Tint keeps the white heading readable over any photo. */}
                <View
                  pointerEvents="none"
                  className="absolute inset-0 bg-brand-900/55"
                />
              </>
            ) : (
              <>
                <View
                  pointerEvents="none"
                  className="absolute -right-16 -top-16 size-56 rounded-full bg-brand-500"
                />
                <View
                  pointerEvents="none"
                  className="absolute -left-10 bottom-4 size-32 rounded-full bg-brand-600"
                />
              </>
            )}
            <View className="mx-auto w-full max-w-xl flex-1">
              <View className="flex-row items-center justify-between gap-3">
                <BrandLogo inverse />
                <View className="shrink-0 rounded-full border border-white/25 bg-white/15 px-3 py-1.5">
                  <Text variant="caption" className="font-semibold text-white">
                    Dành cho học sinh
                  </Text>
                </View>
              </View>
              <View className="flex-1 items-center justify-center py-6">
                <View className="size-20 items-center justify-center rounded-[26px] bg-white shadow-lg">
                  <Icon
                    name={school ? "log-in" : "book-open"}
                    size={36}
                    color={theme.primary}
                  />
                </View>
                <Text
                  accessibilityRole="header"
                  variant="display"
                  className="mt-5 text-center text-white"
                >
                  Đăng nhập
                </Text>
                <Text variant="lead" className="mt-2 text-center text-white/85">
                  {school
                    ? "Dùng tài khoản học sinh do nhà trường cấp."
                    : "Chọn trường của bạn để bắt đầu."}
                </Text>
              </View>
            </View>
          </View>

          <View className="-mt-12 px-5">
            <View className="mx-auto w-full max-w-xl gap-4 rounded-3xl border border-line bg-white p-5 shadow-lg">
              <SchoolPicker
                value={shownSchool}
                busy={Boolean(pendingSchool)}
                disabled={isSubmitting}
                onSelect={(next) => void handleSelectSchool(next)}
              />
              {schoolError ? <ErrorNote message={schoolError} /> : null}

              {ready ? (
                <>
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
                    size="lg"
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
                    size="lg"
                    onSubmitEditing={handleLogin}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setMode("recovery")}
                    disabled={isSubmitting}
                    className="-mt-2 self-end py-1"
                  >
                    <Text variant="label" className="text-brand-600">
                      Quên mật khẩu?
                    </Text>
                  </Pressable>
                  {error ? <ErrorNote message={error} /> : null}
                  <AppButton
                    label="Đăng nhập"
                    size="lg"
                    loading={isSubmitting}
                    onPress={handleLogin}
                  />
                </>
              ) : (
                <View className="flex-row items-center gap-2 px-1">
                  <Icon name="info" size={14} color={colors.muted} />
                  <Text variant="label" className="flex-1 font-normal text-muted">
                    Chọn trường để hiện ô đăng nhập.
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View className="min-h-20 flex-1 flex-row items-end justify-center gap-2 px-5 pt-8">
            <Icon name="shield" size={14} color={colors.subtle} />
            <Text variant="caption" className="text-subtle">
              Tài khoản do nhà trường cấp và quản lý
            </Text>
          </View>
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}
