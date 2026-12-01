import { useEffect, useState, type ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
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
  hideHeader = false,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Skip the title block where the tab bar already names the screen. */
  hideHeader?: boolean;
  onBack?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
}) {
  // The pull-to-refresh spinner only shows for a pull: first loads already
  // show the centred ScreenState, and two spinners at once look broken.
  const [pulled, setPulled] = useState(false);
  useEffect(() => {
    if (!refreshing) setPulled(false);
  }, [refreshing]);
  return (
    <Screen
      scrollable
      className="pb-32 pt-4"
      scrollViewProps={
        onRefresh
          ? {
              refreshControl: (
                <RefreshControl
                  refreshing={pulled && refreshing}
                  onRefresh={() => {
                    setPulled(true);
                    onRefresh();
                  }}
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
      {hideHeader ? null : (
        <>
          <Text
            accessibilityRole="header"
            variant="title" className="font-extrabold text-ink"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text variant="label" className="font-normal mt-2 text-muted">{subtitle}</Text>
          ) : null}
        </>
      )}
      <View className={`${hideHeader ? "" : "mt-6 "}gap-4`}>{children}</View>
    </Screen>
  );
}
/**
 * School-colour header shared by the student tab screens. Fixed layout (one-line
 * subtitle, always-present stats row) so every tab's header is the same height.
 */
export function BrandHero({
  icon,
  title,
  subtitle,
  stats = [],
  inset = true,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  stats?: Array<{ value: number; label: string }>;
  /** Pull the header flush to the top edge of a `pt-4` screen. */
  inset?: boolean;
}) {
  return (
    <View
      className={`-mx-5 overflow-hidden rounded-b-[32px] bg-brand-700 px-5 pb-7 pt-6 ${inset ? "-mt-4" : "rounded-t-[32px]"}`}
    >
      <View
        pointerEvents="none"
        className="absolute -right-14 -top-20 size-56 rounded-full bg-brand-500"
      />
      <View
        pointerEvents="none"
        className="absolute -bottom-12 -left-10 size-32 rounded-full bg-brand-600"
      />
      <View className="flex-row items-center gap-4">
        <View className="size-14 items-center justify-center rounded-2xl bg-white/15">
          <Icon name={icon} size={28} color="#ffffff" />
        </View>
        <View className="min-w-0 flex-1">
          <Text
            accessibilityRole="header"
            variant="title"
            numberOfLines={1}
            className="text-white"
          >
            {title}
          </Text>
          <Text
            variant="label"
            numberOfLines={1}
            className="mt-1 font-normal text-white/80"
          >
            {subtitle}
          </Text>
        </View>
      </View>
      <View className="mt-5 h-10 flex-row gap-3">
        {stats.map((stat) => (
          <View
            key={stat.label}
            className="flex-row items-center gap-1.5 rounded-full bg-white/15 px-4"
          >
            <Text variant="heading" className="text-white">
              {stat.value}
            </Text>
            <Text variant="label" className="text-white/85">
              {stat.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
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
  wrap = false,
}: {
  items: Array<{ id: T; label: string }>;
  value: T;
  onChange: (id: T) => void;
  label: string;
  /** Wrap onto several lines (for popups) instead of scrolling sideways. */
  wrap?: boolean;
}) {
  const chips = items.map((item) => (
    <Pressable
      key={item.id}
      accessibilityRole="radio"
      accessibilityLabel={item.label}
      accessibilityState={{ checked: value === item.id }}
      onPress={() => onChange(item.id)}
      className={`min-h-11 justify-center rounded-full px-4 ${item.id === value ? "bg-brand-600" : wrap ? "bg-slate-100" : "bg-white"}`}
    >
      <Text
        variant="label" className={`font-bold ${item.id === value ? "text-white" : "text-muted"}`}
      >
        {item.label}
      </Text>
    </Pressable>
  ));
  return (
    <View>
      <Text variant="caption" className="mb-2 font-bold text-subtle">{label}</Text>
      {wrap ? (
        <View className="flex-row flex-wrap gap-2">{chips}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 pb-1"
        >
          {chips}
        </ScrollView>
      )}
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
