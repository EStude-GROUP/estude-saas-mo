import { ActivityIndicator, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { colors } from "@/theme/colors";

export function SplashScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-6 bg-canvas">
      <BrandLogo />
      <ActivityIndicator size="small" color={colors.brand[600]} />
      <View className="absolute bottom-16 flex-row items-center gap-2">
        <View className="size-1.5 rounded-full bg-emerald-400" />
        <Text variant="caption" className="font-medium text-muted">Đang sắp xếp không gian của bạn</Text>
      </View>
    </View>
  );
}
