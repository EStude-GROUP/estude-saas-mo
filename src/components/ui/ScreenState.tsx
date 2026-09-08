import { ActivityIndicator, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppText as Text } from "@/components/ui/Typography";

import { colors } from "@/theme/colors";

interface ScreenStateProps {
  loading?: boolean;
  title?: string;
  message?: string;
  icon?: keyof typeof Feather.glyphMap;
  onRetry?: () => void;
}

export function ScreenState({ loading, title, message, icon = "inbox", onRetry }: ScreenStateProps) {
  return (
    <View className="items-center px-4 py-10">
      <View className="size-14 items-center justify-center rounded-3xl bg-white shadow-sm">
        {loading ? <ActivityIndicator color={colors.brand[600]} /> : <Feather name={icon} size={23} color={colors.subtle} />}
      </View>
      <Text className="mt-4 text-center text-lg font-bold text-ink">{loading ? "Đang chuẩn bị dữ liệu" : title ?? "Chưa có nội dung"}</Text>
      <Text className="mt-2 text-center text-base leading-6 text-muted">{loading ? "Chỉ mất một chút thôi." : message ?? "Nội dung sẽ xuất hiện tại đây khi có dữ liệu."}</Text>
      {!loading && onRetry ? (
        <Pressable onPress={onRetry} className="mt-4 min-h-11 justify-center rounded-full bg-white px-5 shadow-sm">
          <Text className="text-sm font-bold text-brand-700">Thử lại</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
