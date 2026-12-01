import type { ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/layout/Screen";
import { AppText as Text } from "@/components/ui/Typography";
import { ScreenState } from "@/components/ui/ScreenState";
import { colors } from "@/theme/colors";

export function StudentPage({
  title,
  subtitle,
  onBack,
  refreshing = false,
  onRefresh,
  children,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
}) {
  return (
    <Screen
      scrollable
      className="pb-32 pt-4"
      scrollViewProps={
        onRefresh
          ? {
              refreshControl: (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.brand[600]}
                />
              ),
            }
          : undefined
      }
    >
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          className="mb-4 min-h-11 flex-row items-center gap-2 self-start rounded-full bg-white px-4"
        >
          <Icon name="arrow-left" size={18} color={colors.ink} />
          <Text variant="label" className="font-bold text-ink">Quay lại</Text>
        </Pressable>
      ) : null}
      <Text
        accessibilityRole="header"
        variant="title" className="font-extrabold text-ink"
      >
        {title}
      </Text>
      {subtitle ? (
        <Text variant="label" className="font-normal mt-2 text-muted">{subtitle}</Text>
      ) : null}
      <View className="mt-6 gap-4">{children}</View>
    </Screen>
  );
}
export function DataState({
  state,
  empty,
  children,
}: {
  state: {
    isLoading: boolean;
    error: string | null;
    data: unknown;
    reload: () => Promise<void>;
  };
  empty?: boolean;
  children: ReactNode;
}) {
  if (state.isLoading) return <ScreenState loading />;
  if (state.error)
    return (
      <ScreenState
        title="Không thể tải dữ liệu"
        message={state.error}
        onRetry={() => void state.reload()}
      />
    );
  if (empty)
    return (
      <ScreenState
        title="Chưa có dữ liệu"
        message="Nội dung sẽ xuất hiện khi được nhà trường cập nhật."
      />
    );
  return <>{children}</>;
}
export function Chips<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: Array<{ id: T; label: string }>;
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <View>
      <Text variant="caption" className="mb-2 font-bold text-subtle">{label}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2 pb-1"
      >
        {items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="radio"
            accessibilityLabel={item.label}
            accessibilityState={{ checked: value === item.id }}
            onPress={() => onChange(item.id)}
            className={`min-h-11 justify-center rounded-full px-4 ${item.id === value ? "bg-brand-600" : "bg-white"}`}
          >
            <Text
              variant="label" className={`font-bold ${item.id === value ? "text-white" : "text-muted"}`}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
export function LabelValue({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4 py-2">
      <Text variant="label" className="font-normal flex-1 text-muted">{label}</Text>
      <Text variant="label" className="flex-1 text-right font-bold text-ink">
        {value}
      </Text>
    </View>
  );
}
export function ErrorNotice({ message }: { message: string | null }) {
  return message ? (
    <Text
      accessibilityRole="alert"
      variant="label" className="font-normal rounded-2xl bg-red-50 p-4 text-red-700"
    >
      {message}
    </Text>
  ) : null;
}
export const dateLabel = (value: string | null | undefined) =>
  value && !Number.isNaN(Date.parse(value))
    ? new Date(value).toLocaleString("vi-VN")
    : "Chưa có";
