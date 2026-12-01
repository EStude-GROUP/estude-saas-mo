import { View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { Icon, type IconName } from "@/components/ui/Icon";

import { AppCard } from "@/components/ui/AppCard";
import { colors } from "@/theme/colors";

interface StatCardProps {
  icon: IconName;
  label: string;
  value: string;
  tone?: "blue" | "green" | "orange";
}

const toneStyles = {
  blue: { background: "bg-brand-100", color: colors.brand[600] },
  green: { background: "bg-emerald-100", color: "#059669" },
  orange: { background: "bg-orange-100", color: "#EA580C" },
};

export function StatCard({ icon, label, value, tone = "blue" }: StatCardProps) {
  const style = toneStyles[tone];
  return (
    <AppCard className="min-h-32 flex-1 p-4">
      <View className={`size-10 items-center justify-center rounded-2xl ${style.background}`}>
        <Icon name={icon} size={19} color={style.color} />
      </View>
      <Text variant="title" className="mt-4 font-extrabold text-ink">{value}</Text>
      <Text variant="caption" className="mt-1 font-medium text-muted">{label}</Text>
    </AppCard>
  );
}
