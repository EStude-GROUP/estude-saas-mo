import { useState } from "react";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppText as Text } from "@/components/ui/Typography";
import { AccountSecurityForm } from "./AccountSecurityForm";

export function PasswordRecoveryScreen({ onBack }: { onBack: () => void }) {
  const [complete, setComplete] = useState(false);
  return (
    <Screen scrollable className="px-6 pb-10 pt-6">
      <AppButton label="← Đăng nhập" variant="ghost" onPress={onBack} />
      <Text
        accessibilityRole="header"
        className="mt-8 text-3xl font-bold text-brand-600"
      >
        Quên mật khẩu
      </Text>
      {complete ? (
        <>
          <Text
            accessibilityRole="alert"
            className="mt-5 rounded-xl bg-emerald-50 p-4 text-base leading-7 text-emerald-700"
          >
            Đã đặt lại mật khẩu. Đăng nhập bằng mật khẩu mới; các phiên cũ đã
            được đăng xuất.
          </Text>
          <AppButton className="mt-5" label="Đăng nhập" onPress={onBack} />
        </>
      ) : (
        <>
          <Text className="mt-3 text-base leading-7 text-muted">
            Nhận mã xác thực qua email khôi phục đã lưu trong tài khoản.
          </Text>
          <AccountSecurityForm onComplete={() => setComplete(true)} />
        </>
      )}
    </Screen>
  );
}
