import { forwardRef, useState } from "react";
import { Pressable, TextInput as NativeTextInput, View, type TextInputProps } from "react-native";
import { Feather } from "@expo/vector-icons";

import { colors } from "@/theme/colors";
import { AppText as Text, AppTextInput as TextInput } from "@/components/ui/Typography";

interface AppTextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  icon?: keyof typeof Feather.glyphMap;
}

export const AppTextField = forwardRef<NativeTextInput, AppTextFieldProps>(function AppTextField(
  { label, error, icon, secureTextEntry, className = "", ...props },
  ref,
) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPasswordField = secureTextEntry === true;

  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold text-ink">{label}</Text>
      <View
        className={`h-14 flex-row items-center rounded-2xl border bg-white px-4 shadow-sm ${error ? "border-red-300" : "border-line"}`}
      >
        {icon ? <Feather name={icon} size={20} color={colors.muted} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.subtle}
          secureTextEntry={isPasswordField && !isPasswordVisible}
          className={`flex-1 px-3 text-base text-ink ${className}`}
          {...props}
        />
        {isPasswordField ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPasswordVisible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            hitSlop={8}
            onPress={() => setIsPasswordVisible((visible) => !visible)}
          >
            <Feather name={isPasswordVisible ? "eye-off" : "eye"} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
    </View>
  );
});
