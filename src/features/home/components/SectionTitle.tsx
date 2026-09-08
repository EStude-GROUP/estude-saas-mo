import { View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";

export function SectionTitle({ title, action }: { title: string; action?: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-lg font-extrabold text-ink">{title}</Text>
      {action ? <Text className="text-sm font-semibold text-brand-600">{action}</Text> : null}
    </View>
  );
}
