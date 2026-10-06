import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { useAuth } from "@/features/auth/context/AuthContext";
import { authApi } from "@/features/auth/api/auth-api";
import { passwordError } from "@/lib/account-validation";
import type { OtpChallenge } from "@/types/auth";

export function AccountSecurityForm({
  firstLogin = false,
  onComplete,
}: {
  firstLogin?: boolean;
  onComplete: () => void;
}) {
  const { user, accessToken } = useAuth();
  const [identity, setIdentity] = useState(
    firstLogin ? (user?.email ?? "") : "",
  );
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(
      () => setCooldown((current) => Math.max(0, current - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [cooldown]);
  async function sendCode() {
    if (lock.current || cooldown) return;
    const normalized = identity.trim().toLowerCase();
    const valid = firstLogin
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
      : /^[a-z0-9._-]{3,50}$/.test(normalized);
    if (!valid) {
      setError(
        firstLogin ? "Email không hợp lệ." : "Tên tài khoản không hợp lệ.",
      );
      return;
    }
    if (firstLogin && !accessToken) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const value = firstLogin
        ? await authApi.requestFirstLoginOtp(accessToken!, normalized)
        : await authApi.requestPasswordReset(normalized);
      setChallenge(value);
      setCode("");
      setCooldown(value.retryAfter);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Không thể gửi mã xác thực.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function complete() {
    if (lock.current) return;
    const invalid = passwordError(password, confirmation);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (!challenge || !/^\d{6}$/.test(code)) {
      setError("Vui lòng nhập mã xác thực gồm 6 chữ số.");
      return;
    }
    if (firstLogin && !accessToken) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const payload = {
        challengeId: challenge.challengeId,
        code,
        newPassword: password,
        confirmNewPassword: confirmation,
      };
      if (firstLogin)
        await authApi.completeFirstLogin(accessToken!, {
          ...payload,
          email: identity.trim().toLowerCase(),
        });
      else await authApi.resetPassword(payload);
      setPassword("");
      setConfirmation("");
      setCode("");
      onComplete();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Không thể đổi mật khẩu.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <View className="mt-5 gap-4">
      {error ? (
        <Text
          accessibilityRole="alert"
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </Text>
      ) : null}
      <AppTextField
        label={firstLogin ? "Email khôi phục" : "Tài khoản"}
        accessibilityLabel={firstLogin ? "Email khôi phục" : "Tài khoản"}
        value={identity}
        onChangeText={(value) => {
          setIdentity(value);
          setChallenge(null);
          setCode("");
        }}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={firstLogin ? "email-address" : "default"}
        autoComplete={firstLogin ? "email" : "username"}
        editable={!busy && (firstLogin || !challenge)}
      />
      {firstLogin || !challenge ? (
        <AppButton
          label={
            cooldown
              ? `Gửi lại mã sau ${cooldown}s`
              : challenge
                ? "Gửi lại mã"
                : "Gửi mã xác thực"
          }
          variant={firstLogin ? "secondary" : "primary"}
          disabled={busy || cooldown > 0}
          loading={busy && !challenge}
          onPress={() => void sendCode()}
        />
      ) : null}
      {challenge ? (
        <>
          <Text
            accessibilityRole="text"
            className="rounded-xl bg-blue-50 p-3 text-sm leading-6 text-brand-700"
          >
            {firstLogin
              ? "Đã gửi mã đến email của bạn."
              : "Nếu tài khoản có email khôi phục, mã xác thực sẽ được gửi đến email đó. Nếu chưa có email, hãy liên hệ nhà trường."}{" "}
            Mã có hiệu lực 10 phút.
          </Text>
          <AppTextField
            label="Mã xác thực"
            accessibilityLabel="Mã xác thực"
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, ""))}
            maxLength={6}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            editable={!busy}
          />
        </>
      ) : null}
      {firstLogin || challenge ? (
        <>
          <AppTextField
            label="Mật khẩu mới"
            accessibilityLabel="Mật khẩu mới"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            editable={!busy}
          />
          <Text className="text-xs leading-5 text-muted">
            8–128 ký tự, có chữ hoa, chữ thường, số, ký tự đặc biệt và không có
            khoảng trắng.
          </Text>
          <AppTextField
            label="Nhập lại mật khẩu mới"
            accessibilityLabel="Nhập lại mật khẩu mới"
            value={confirmation}
            onChangeText={setConfirmation}
            secureTextEntry
            autoComplete="new-password"
            editable={!busy}
          />
          <AppButton
            label={firstLogin ? "Hoàn tất & đăng nhập lại" : "Đặt lại mật khẩu"}
            disabled={busy || !challenge}
            loading={busy && Boolean(challenge)}
            onPress={() => void complete()}
          />
        </>
      ) : null}
      {!firstLogin && challenge ? (
        <>
          <AppButton
            label={cooldown ? `Gửi lại mã sau ${cooldown}s` : "Gửi lại mã"}
            variant="ghost"
            disabled={busy || cooldown > 0}
            onPress={() => void sendCode()}
          />
          <AppButton
            label="Đổi tài khoản"
            variant="ghost"
            disabled={busy}
            onPress={() => {
              setChallenge(null);
              setCode("");
              setPassword("");
              setConfirmation("");
              setError("");
            }}
          />
        </>
      ) : null}
    </View>
  );
}
