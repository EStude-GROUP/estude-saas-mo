import { colors } from "@/theme/colors";
import type { School } from "@/types/school";

const weights: Record<string, number> = {
  50: 0.96,
  100: 0.9,
  200: 0.77,
  300: 0.58,
  400: 0.32,
  500: 0.12,
  600: 0,
  700: -0.15,
  800: -0.3,
  900: -0.45,
};
const channels = (hex: string) =>
  [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
const hexColor = (rgb: number[]) =>
  `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`;

export function schoolDisplayName(school: School | null | undefined) {
  return school?.branding?.displayName?.trim() || school?.name || "EStude";
}

export function schoolPalette(school?: School | null) {
  const configured = school?.branding?.primaryColor;
  const primary =
    configured && /^#[a-f0-9]{6}$/i.test(configured)
      ? configured
      : colors.brand[600];
  const base = channels(primary);
  const shades = Object.fromEntries(
    Object.entries(weights).map(([shade, weight]) => [
      shade,
      hexColor(
        base.map((channel) =>
          Math.round(
            weight >= 0
              ? channel + (255 - channel) * weight
              : channel * (1 + weight),
          ),
        ),
      ),
    ]),
  );
  const linear = base.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance =
    0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  const onPrimary = 1.05 / (luminance + 0.05) >= 4.5 ? "#ffffff" : "#12233f";
  const canvas = school
    ? hexColor(
        base.map((channel) => Math.round(channel + (255 - channel) * 0.97)),
      )
    : colors.canvas;
  const variables = Object.fromEntries(
    Object.entries(shades).map(([shade, hex]) => [
      `--color-brand-${shade}`,
      channels(hex).join(" "),
    ]),
  );
  variables["--color-canvas"] = channels(canvas).join(" ");
  return { primary, onPrimary, canvas, shades, variables };
}
