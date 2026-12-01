import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { Icon } from "@/components/ui/Icon";
import { AppText as Text } from "@/components/ui/Typography";
import { colors } from "@/theme/colors";

/** Square "sliders" button that opens a FilterSheet; shows how many filters are on. */
export function FilterButton({
  label,
  count,
  onPress,
}: {
  label: string;
  count: number;
  onPress: () => void;
}) {
  const on = count > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`size-[52px] items-center justify-center rounded-2xl ${on ? "bg-brand-600" : "bg-slate-100"}`}
    >
      <Icon
        name="sliders"
        size={22}
        color={on ? "#ffffff" : colors.brand[700]}
      />
      {on ? (
        <View className="absolute -right-1 -top-1 min-w-5 items-center rounded-full border-2 border-white bg-red-500 px-1">
          <Text variant="caption" className="font-bold text-white">
            {count}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Bottom-sheet popup for secondary filters, so they don't push the list down.
 * Filters apply as they change; the footer resets them or closes the sheet.
 */
export function FilterSheet({
  visible,
  onClose,
  onReset,
  title = "Bộ lọc",
  resultLabel = "Xem kết quả",
  children,
}: {
  visible: boolean;
  onClose: () => void;
  onReset: () => void;
  title?: string;
  resultLabel?: string;
  children: ReactNode;
}) {
  const { height } = useWindowDimensions();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel="Đóng bộ lọc"
        onPress={onClose}
        className="flex-1 justify-end bg-black/40"
      >
        <Pressable
          accessibilityViewIsModal
          onPress={() => undefined}
          style={{ maxHeight: height * 0.85 }}
          className="rounded-t-[32px] bg-white pb-8 pt-3"
        >
          <View className="mb-3 h-1.5 w-12 self-center rounded-full bg-slate-200" />
          <View className="flex-row items-center justify-between px-5">
            <Text variant="heading" className="text-xl font-extrabold text-ink">
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              onPress={onClose}
              className="size-11 items-center justify-center rounded-full bg-slate-100"
            >
              <Icon name="x" size={20} color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView
            className="mt-2"
            contentContainerClassName="gap-5 px-5 py-3"
            keyboardShouldPersistTaps="handled"
          >
            {visible ? children : null}
          </ScrollView>
          <View className="mt-2 flex-row gap-3 border-t border-line px-5 pt-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Xóa bộ lọc"
              onPress={onReset}
              className="min-h-12 flex-1 items-center justify-center rounded-2xl bg-slate-100"
            >
              <Text variant="label" className="font-bold text-ink">
                Xóa bộ lọc
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              className="min-h-12 flex-1 items-center justify-center rounded-2xl bg-brand-600"
            >
              <Text variant="label" className="font-bold text-white">
                {resultLabel}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
