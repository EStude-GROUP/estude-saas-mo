import { ActivityIndicator, Pressable, type PressableProps } from "react-native";

import { colors } from "@/theme/colors";
import { AppText as Text } from "@/components/ui/Typography";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface AppButtonProps extends PressableProps {
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
}

const variants: Record<ButtonVariant, { container: string; text: string; spinner: string }> = {
  primary: {
    container: "bg-brand-600 active:bg-brand-700 shadow-sm",
    text: "text-white",
    spinner: colors.white,
  },
  secondary: {
    container: "bg-white active:bg-slate-50 shadow-sm",
    text: "text-ink",
    spinner: colors.brand[700],
  },
  ghost: {
    container: "bg-transparent active:bg-brand-50",
    text: "text-brand-700",
    spinner: colors.brand[700],
  },
  danger: {
    container: "bg-rose-50 active:bg-rose-100",
    text: "text-rose-700",
    spinner: colors.danger,
  },
};

export function AppButton({
  label,
  variant = "primary",
  loading = false,
  fullWidth = true,
  disabled,
  className = "",
  ...props
}: AppButtonProps) {
  const style = variants[variant];

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      className={`h-14 items-center justify-center rounded-3xl px-5 ${style.container} ${fullWidth ? "w-full" : ""} ${disabled || loading ? "opacity-60" : ""} ${className}`}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={style.spinner} />
      ) : (
        <Text className={`text-base font-bold ${style.text}`}>{label}</Text>
      )}
    </Pressable>
  );
}
