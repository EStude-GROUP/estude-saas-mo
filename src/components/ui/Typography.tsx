import { forwardRef } from "react";
import type {
  TextInputInstance,
  TextInputProps,
  TextProps,
} from "react-native";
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

/**
 * Shared type scale. Pick by role, not by size:
 * - display: hero titles (sign-in, password recovery)
 * - title: screen titles
 * - heading: section and card titles
 * - lead: prominent body text, large inputs/buttons, hero subtitles
 * - body: default reading text
 * - label: form labels, text links, notices
 * - caption: meta text, hints, badges
 * A font-* class in className still overrides the variant weight.
 */
export const textVariants = {
  display: { size: "text-[30px]", leading: "leading-10 tracking-tight", font: "font-extrabold" },
  title: { size: "text-2xl", leading: "leading-8", font: "font-extrabold" },
  heading: { size: "text-lg", leading: "leading-7", font: "font-bold" },
  lead: { size: "text-[17px]", leading: "leading-[26px]", font: "font-normal" },
  body: { size: "text-base", leading: "leading-6", font: "font-normal" },
  label: { size: "text-[15px]", leading: "leading-[22px]", font: "font-semibold" },
  caption: { size: "text-[13px]", leading: "leading-5", font: "font-normal" },
} as const;

export type TextVariant = keyof typeof textVariants;

function withVariant(variant: TextVariant | undefined, className: string | undefined, includeLeading: boolean) {
  if (!variant) return className;
  const { size, leading, font } = textVariants[variant];
  return [size, includeLeading ? leading : "", font, className ?? ""].join(" ");
}

export function AppText({
  variant,
  className,
  style,
  ...props
}: TextProps & { className?: string; variant?: TextVariant }) {
  const typography = resolveTypography(withVariant(variant, className, true));
  return <NativeText {...props} className={typography.className} style={[{ fontFamily: typography.fontFamily }, style]} />;
}

export const AppTextInput = forwardRef<
  TextInputInstance,
  TextInputProps & { className?: string; variant?: TextVariant }
>(function AppTextInput({ variant, className, style, ...props }, ref) {
  // Line height on Android inputs shifts the caret, so inputs take size and weight only.
  const typography = resolveTypography(withVariant(variant, className, false));
  return <NativeTextInput ref={ref} {...props} className={typography.className} style={[{ fontFamily: typography.fontFamily }, style]} />;
});
