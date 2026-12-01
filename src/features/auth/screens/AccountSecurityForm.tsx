import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { AppText as Text } from "@/components/ui/Typography";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { useAuth } from "@/features/auth/context/AuthContext";
import { authApi } from "@/features/auth/api/auth-api";
import { passwordError } from "@/lib/account-validation";
import { colors } from "@/theme/colors";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import type { OtpChallenge } from "@/types/auth";

export type AccountSecurityStep = "request" | "verify";

export function AccountSecurityForm({
  firstLogin = false,
  onComplete,
  onStepChange,
  size = "md",
  className = "mt-5",
}: {
  firstLogin?: boolean;
  onComplete: () => void;
  /** Reports whether a verification code has been sent. */
  onStepChange?: (step: AccountSecurityStep) => void;
  /** "lg" enlarges text, e.g. on the full-screen password recovery. */
  size?: "md" | "lg";
  className?: string;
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
  const theme = useSchoolTheme();
  useEffect(() => {
    onStepChange?.(challenge ? "verify" : "request");
  }, [challenge, onStepChange]);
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
    <View className={`gap-4 ${className}`}>
      {error ? (
        <View className="flex-row gap-3 rounded-2xl bg-red-50 px-4 py-3">
          <Icon name="alert-circle" size={18} color={colors.danger} />
          <Text
            accessibilityRole="alert"
            variant="label"
            className="flex-1 font-normal text-red-700"
          >
            {error}
          </Text>
        </View>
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
        icon={firstLogin ? "mail" : "user"}
        placeholder={firstLogin ? "Nhập email khôi phục" : "Nhập tên tài khoản"}
        returnKeyType="send"
        onSubmitEditing={() => void sendCode()}
        size={size}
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
          size={size}
          disabled={busy || cooldown > 0}
          loading={busy && !challenge}
          onPress={() => void sendCode()}
        />
      ) : null}
      {challenge ? (
        <>
          <View className="flex-row gap-3 rounded-2xl bg-brand-50 px-4 py-3">
            <Icon name="mail" size={18} color={theme.primary} />
            <Text
              accessibilityRole="text"
              variant="label"
              className="flex-1 font-normal text-brand-700"
            >
              {firstLogin
                ? "Đã gửi mã đến email của bạn."
                : "Nếu tài khoản có email khôi phục, mã xác thực sẽ được gửi đến email đó. Nếu chưa có email, hãy liên hệ nhà trường."}{" "}
              Mã có hiệu lực 10 phút.
            </Text>
          </View>
          <AppTextField
            label="Mã xác thực"
            accessibilityLabel="Mã xác thực"
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, ""))}
            maxLength={6}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            editable={!busy}
            icon="hash"
            placeholder="Mã gồm 6 chữ số"
            size={size}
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
            icon="lock"
            placeholder="Nhập mật khẩu mới"
            size={size}
          />
          <Text variant="caption" className="-mt-2 text-muted">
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
            icon="lock"
            placeholder="Nhập lại mật khẩu mới"
            returnKeyType="done"
            onSubmitEditing={() => void complete()}
            size={size}
          />
          <AppButton
            label={firstLogin ? "Hoàn tất & đăng nhập lại" : "Đặt lại mật khẩu"}
            disabled={busy || !challenge}
            loading={busy && Boolean(challenge)}
            size={size}
            onPress={() => void complete()}
          />
        </>
      ) : null}
      {!firstLogin && challenge ? (
        <View className="flex-row items-center justify-between">
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            hitSlop={8}
            className={`flex-row items-center gap-1.5 py-1 ${busy ? "opacity-50" : ""}`}
            onPress={() => {
              setChallenge(null);
              setCode("");
              setPassword("");
              setConfirmation("");
              setError("");
            }}
          >
            <Icon name="user" size={16} color={colors.muted} />
            <Text variant="label" className="text-muted">
              Đổi tài khoản
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busy || cooldown > 0}
            hitSlop={8}
            className={`flex-row items-center gap-1.5 py-1 ${busy || cooldown > 0 ? "opacity-50" : ""}`}
            onPress={() => void sendCode()}
          >
            <Icon name="refresh-cw" size={15} color={theme.primary} />
            <Text variant="label" className="text-brand-600">
              {cooldown ? `Gửi lại mã sau ${cooldown}s` : "Gửi lại mã"}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
