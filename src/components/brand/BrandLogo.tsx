import { Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { colors } from "@/theme/colors";

export function BrandLogo({ inverse = false }: { inverse?: boolean }) {
  return (
    <View className="flex-row items-center gap-3" accessibilityLabel="EStude">
      <View className={`size-11 items-center justify-center rounded-2xl ${inverse ? "bg-white" : "bg-brand-600"}`}>
        <Feather name="book-open" size={22} color={inverse ? colors.brand[600] : colors.white} />
      </View>
      <Text className={`text-2xl font-extrabold tracking-tight ${inverse ? "text-white" : "text-ink"}`}>
        E<Text className={inverse ? "text-brand-100" : "text-brand-600"}>Stude</Text>
      </Text>
    </View>
  );
}
