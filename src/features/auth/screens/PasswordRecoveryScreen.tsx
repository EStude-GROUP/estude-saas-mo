import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppText as Text } from "@/components/ui/Typography";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import { schoolDisplayName } from "@/theme/school-branding";
import { colors } from "@/theme/colors";
import {
  AccountSecurityForm,
  type AccountSecurityStep,
} from "./AccountSecurityForm";

type Stage = AccountSecurityStep | "done";

const stages: Record<
  Stage,
  { icon: IconName; title: string; subtitle: string }
> = {
  request: {
    icon: "key",
    title: "Quên mật khẩu",
    subtitle: "Nhập tài khoản để nhận mã xác thực qua email khôi phục.",
  },
  verify: {
    icon: "mail",
    title: "Kiểm tra email",
    subtitle: "Nhập mã 6 chữ số đã gửi đến email và đặt mật khẩu mới.",
  },
  done: {
    icon: "check",
    title: "Đã đổi mật khẩu",
    subtitle: "Bạn có thể đăng nhập bằng mật khẩu mới.",
  },
};

function StepIndicator({ stage }: { stage: AccountSecurityStep }) {
  const steps = ["Xác minh tài khoản", "Mật khẩu mới"];
  const current = stage === "request" ? 0 : 1;
  return (
    <View className="flex-row items-center gap-2">
      {steps.map((label, index) => {
        const active = index <= current;
        return (
          <View
            key={label}
            className={`flex-row items-center gap-2 ${index === 0 ? "" : "flex-1"}`}
          >
            {index > 0 ? (
              <View
                className={`h-0.5 flex-1 rounded-full ${active ? "bg-brand-600" : "bg-line"}`}
              />
            ) : null}
            <View
              className={`size-7 items-center justify-center rounded-full ${active ? "bg-brand-600" : "bg-slate-100"}`}
            >
              {index < current ? (
                <Icon name="check" size={14} color={colors.white} />
              ) : (
                <Text
                  variant="caption"
                  className={`font-bold ${active ? "text-white" : "text-muted"}`}
                >
                  {index + 1}
                </Text>
              )}
            </View>
            <Text
              variant="caption"
              className={`font-semibold ${index === current ? "text-ink" : "text-muted"}`}
            >
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Full-screen password reset, styled like the sign-in screen. */
export function PasswordRecoveryScreen({ onBack }: { onBack: () => void }) {
  const theme = useSchoolTheme();
  const [stage, setStage] = useState<Stage>("request");
  const content = stages[stage];
  const schoolName = theme.school ? schoolDisplayName(theme.school) : null;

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
            <View
              pointerEvents="none"
              className="absolute -right-16 -top-16 size-56 rounded-full bg-brand-500"
            />
            <View
              pointerEvents="none"
              className="absolute -left-10 bottom-4 size-32 rounded-full bg-brand-600"
            />
            <View className="mx-auto w-full max-w-xl flex-1">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Quay lại đăng nhập"
                hitSlop={8}
                onPress={onBack}
                className="flex-row items-center gap-1.5 self-start rounded-full border border-white/25 bg-white/15 py-2 pl-3 pr-4 active:bg-white/25"
              >
                <Icon name="arrow-left" size={18} color={colors.white} />
                <Text variant="label" className="text-white">
                  Đăng nhập
                </Text>
              </Pressable>
              <View className="flex-1 items-center justify-center py-6">
                <View className="size-20 items-center justify-center rounded-[26px] bg-white shadow-lg">
                  <Icon name={content.icon} size={34} color={theme.primary} />
                </View>
                <Text
                  accessibilityRole="header"
                  variant="display"
                  className="mt-5 text-center text-white"
                >
                  {content.title}
                </Text>
                <Text variant="lead" className="mt-2 px-2 text-center text-white/85">
                  {content.subtitle}
                </Text>
              </View>
            </View>
          </View>

          <View className="-mt-12 px-5">
            <View className="mx-auto w-full max-w-xl rounded-3xl border border-line bg-white p-5 shadow-lg">
              {stage === "done" ? (
                <View className="gap-5">
                  <View className="flex-row gap-3 rounded-2xl bg-emerald-50 px-4 py-4">
                    <Icon
                      name="check-circle"
                      size={20}
                      color={colors.success}
                    />
                    <Text
                      accessibilityRole="alert"
                      variant="label"
                      className="flex-1 font-normal text-emerald-800"
                    >
                      Đã đặt lại mật khẩu. Đăng nhập bằng mật khẩu mới; các
                      phiên cũ đã được đăng xuất.
                    </Text>
                  </View>
                  <AppButton label="Đăng nhập" size="lg" onPress={onBack} />
                </View>
              ) : (
                <>
                  <StepIndicator stage={stage} />
                  <AccountSecurityForm
                    size="lg"
                    onStepChange={setStage}
                    onComplete={() => setStage("done")}
                  />
                </>
              )}
            </View>
          </View>

          {/* Takes most of the spare height so the card sits near the vertical centre. */}
          <View className="min-h-20 flex-[4] items-center justify-end px-5 pt-8">
            <Text variant="label" className="text-center font-normal text-muted">
              Chưa có email khôi phục?
              {"\n"}
              Liên hệ {schoolName ?? "nhà trường"}.
            </Text>
          </View>
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}
