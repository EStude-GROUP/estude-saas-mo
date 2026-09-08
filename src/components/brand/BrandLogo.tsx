import { View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { Feather } from "@expo/vector-icons";

import { colors } from "@/theme/colors";

export function BrandLogo({ inverse = false }: { inverse?: boolean }) {
  return (
    <View className="flex-row items-center gap-3" accessibilityLabel="EStude">
      <View className={`size-10 items-center justify-center rounded-2xl ${inverse ? "bg-white" : "bg-brand-50"}`}>
        <Feather name="book-open" size={20} color={colors.brand[600]} />
      </View>
      <Text className={`text-xl font-extrabold tracking-tight ${inverse ? "text-white" : "text-ink"}`}>
        E<Text className={inverse ? "text-brand-100" : "text-brand-600"}>Stude</Text>
      </Text>
    </View>
  );
}
