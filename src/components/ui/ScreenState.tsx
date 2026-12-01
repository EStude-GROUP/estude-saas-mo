import { ActivityIndicator, Pressable, View, useWindowDimensions } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { AppText as Text } from "@/components/ui/Typography";

import { colors } from "@/theme/colors";

interface ScreenStateProps {
  loading?: boolean;
  title?: string;
  message?: string;
  icon?: IconName;
  onRetry?: () => void;
}

export function ScreenState({ loading, title, message, icon = "inbox", onRetry }: ScreenStateProps) {
  const { height } = useWindowDimensions();
  return (
    <View
      className="items-center justify-center px-4 py-10"
      // A loading state fills the space below the header so the spinner sits mid-screen.
      style={loading ? { minHeight: height * 0.5 } : undefined}
    >
      <View className="size-14 items-center justify-center rounded-3xl bg-white shadow-sm">
        {loading ? <ActivityIndicator color={colors.brand[600]} /> : <Icon name={icon} size={23} color={colors.subtle} />}
      </View>
      <Text variant="heading" className="mt-4 text-center font-bold text-ink">{loading ? "Đang chuẩn bị dữ liệu" : title ?? "Chưa có nội dung"}</Text>
      <Text variant="body" className="mt-2 text-center text-muted">{loading ? "Chỉ mất một chút thôi." : message ?? "Nội dung sẽ xuất hiện tại đây khi có dữ liệu."}</Text>
      {!loading && onRetry ? (
        <Pressable onPress={onRetry} className="mt-4 min-h-11 justify-center rounded-full bg-white px-5 shadow-sm">
          <Text variant="label" className="font-bold text-brand-700">Thử lại</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
