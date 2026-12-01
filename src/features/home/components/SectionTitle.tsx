import { View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";

export function SectionTitle({ title, action }: { title: string; action?: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text variant="heading" className="font-extrabold text-ink">{title}</Text>
      {action ? <Text variant="label" className="font-semibold text-brand-600">{action}</Text> : null}
    </View>
  );
}
