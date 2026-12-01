import { forwardRef, useState } from "react";
import { Pressable, TextInput as NativeTextInput, View, type TextInputProps } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";

import { colors } from "@/theme/colors";
import { AppText as Text, AppTextInput as TextInput } from "@/components/ui/Typography";

interface AppTextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  icon?: IconName;
  /** "lg" enlarges label and input text, e.g. on the sign-in screen. */
  size?: "md" | "lg";
}

export const AppTextField = forwardRef<NativeTextInput, AppTextFieldProps>(function AppTextField(
  { label, error, icon, secureTextEntry, size = "md", className = "", ...props },
  ref,
) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPasswordField = secureTextEntry === true;

  return (
    <View className="gap-2">
      <Text variant="label" className="text-ink">{label}</Text>
      <View
        className={`h-14 flex-row items-center rounded-2xl border bg-white px-4 shadow-sm ${error ? "border-red-300" : "border-line"}`}
      >
        {icon ? <Icon name={icon} size={20} color={colors.muted} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.subtle}
          secureTextEntry={isPasswordField && !isPasswordVisible}
          variant={size === "lg" ? "lead" : "body"}
          className={`min-w-0 flex-1 px-3 text-ink ${className}`}
          {...props}
        />
        {isPasswordField ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPasswordVisible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            hitSlop={8}
            onPress={() => setIsPasswordVisible((visible) => !visible)}
          >
            <Icon name={isPasswordVisible ? "eye-off" : "eye"} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text variant="label" className="font-normal text-red-600">{error}</Text> : null}
    </View>
  );
});
