import { ActivityIndicator, View } from "react-native";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { colors } from "@/theme/colors";

export function SplashScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-6 bg-canvas">
      <BrandLogo />
      <ActivityIndicator size="small" color={colors.brand[600]} />
    </View>
  );
}
