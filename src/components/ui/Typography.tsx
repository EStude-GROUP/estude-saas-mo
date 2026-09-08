import { forwardRef } from "react";
import type { TextInputProps, TextProps } from "react-native";
import { Text as NativeText, TextInput as NativeTextInput } from "react-native";

type FontClass =
  | "font-thin"
  | "font-extralight"
  | "font-light"
  | "font-normal"
  | "font-medium"
  | "font-semibold"
  | "font-bold"
  | "font-extrabold"
  | "font-black"
  | "font-mono";

const fontFamilies: Record<FontClass, string> = {
  "font-thin": "Inter_400Regular",
  "font-extralight": "Inter_400Regular",
  "font-light": "Inter_400Regular",
  "font-normal": "Inter_400Regular",
  "font-medium": "Inter_500Medium",
  "font-semibold": "Inter_600SemiBold",
  "font-bold": "Inter_700Bold",
  "font-extrabold": "Inter_800ExtraBold",
  "font-black": "Inter_900Black",
  "font-mono": "Inter_400Regular",
};

const fontClassPattern = /\bfont-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|mono)\b/g;

function resolveTypography(className?: string) {
  const fontClass = className?.match(fontClassPattern)?.at(-1) as FontClass | undefined;
  return {
    className: className?.replace(fontClassPattern, "").replace(/\s+/g, " ").trim(),
    fontFamily: fontFamilies[fontClass ?? "font-normal"],
  };
}

export function AppText({ className, style, ...props }: TextProps & { className?: string }) {
  const typography = resolveTypography(className);
  return <NativeText {...props} className={typography.className} style={[{ fontFamily: typography.fontFamily }, style]} />;
}

export const AppTextInput = forwardRef<NativeTextInput, TextInputProps & { className?: string }>(function AppTextInput(
  { className, style, ...props },
  ref,
) {
  const typography = resolveTypography(className);
  return <NativeTextInput ref={ref} {...props} className={typography.className} style={[{ fontFamily: typography.fontFamily }, style]} />;
});
