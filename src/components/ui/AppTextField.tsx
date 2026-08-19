import { forwardRef, useState } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { Feather } from "@expo/vector-icons";

import { colors } from "@/theme/colors";

interface AppTextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  icon?: keyof typeof Feather.glyphMap;
}

export const AppTextField = forwardRef<TextInput, AppTextFieldProps>(function AppTextField(
  { label, error, icon, secureTextEntry, className = "", ...props },
  ref,
) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPasswordField = secureTextEntry === true;

  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold text-ink">{label}</Text>
      <View
        className={`h-14 flex-row items-center rounded-2xl border bg-white px-4 ${error ? "border-red-400" : "border-brand-100"}`}
      >
        {icon ? <Feather name={icon} size={20} color={colors.muted} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor="#8A99B0"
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
