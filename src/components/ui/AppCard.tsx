import { View, type ViewProps } from "react-native";

export function AppCard({ className = "", ...props }: ViewProps) {
  return <View className={`rounded-2xl border border-line bg-white shadow-sm ${className}`} {...props} />;
}
