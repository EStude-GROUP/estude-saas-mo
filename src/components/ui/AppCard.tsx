import { View, type ViewProps } from "react-native";

export function AppCard({ className = "", ...props }: ViewProps) {
  return <View className={`rounded-3xl border border-brand-100 bg-white ${className}`} {...props} />;
}
