import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { AppText as Text } from "@/components/ui/Typography";
import { colors } from "@/theme/colors";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const pad = (value: number) => String(value).padStart(2, "0");
const toKey = (year: number, month: number, day: number) =>
  `${year}-${pad(month + 1)}-${pad(day)}`;
const parseKey = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match
    ? { year: +match[1], month: +match[2] - 1, day: +match[3] }
    : null;
};
export const formatDayKey = (value: string) => {
  const parts = parseKey(value);
  return parts ? `${pad(parts.day)}/${pad(parts.month + 1)}/${parts.year}` : value;
};

/**
 * Tap-to-open month calendar. `value` is a YYYY-MM-DD day key ("" = none);
 * `today` is the same key for the current day in the school's time zone.
 */
export function DatePickerField({
  label,
  value,
  onChange,
  today,
  markedDays,
  placeholder = "Chọn ngày",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  today: string;
  /** Day keys that get a dot, e.g. days with activity. */
  markedDays?: Set<string>;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const start = parseKey(value) ?? parseKey(today)!;
  const [view, setView] = useState({ year: start.year, month: start.month });

  function show() {
    const at = parseKey(value) ?? parseKey(today)!;
    setView({ year: at.year, month: at.month });
    setOpen(true);
  }
  function shift(delta: number) {
    setView(({ year, month }) => {
      const next = month + delta;
      return { year: year + Math.floor(next / 12), month: ((next % 12) + 12) % 12 };
    });
  }
  function pick(key: string) {
    onChange(key);
    setOpen(false);
  }

  const first = new Date(Date.UTC(view.year, view.month, 1)).getUTCDay();
  const lead = (first + 6) % 7; // Monday-first grid
  const days = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  const cells: Array<number | null> = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <View>
      <Text variant="caption" className="mb-2 font-bold text-subtle">
        {label}
      </Text>
      <View className="h-14 flex-row items-center rounded-2xl border border-line bg-white pl-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value ? formatDayKey(value) : placeholder}`}
          onPress={show}
          className="h-full flex-1 flex-row items-center gap-3"
        >
          <Icon name="calendar" size={22} color={value ? colors.brand[600] : colors.muted} />
          <Text
            variant="lead"
            className={value ? "font-semibold text-ink" : "text-subtle"}
          >
            {value ? formatDayKey(value) : placeholder}
          </Text>
        </Pressable>
        {value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bỏ chọn ngày"
            hitSlop={10}
            onPress={() => onChange("")}
            className="h-full justify-center px-4"
          >
            <Icon name="x" size={22} color={colors.muted} />
          </Pressable>
        ) : (
          <View className="px-4">
            <Icon name="chevron-down" size={22} color={colors.muted} />
          </View>
        )}
      </View>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityLabel="Đóng lịch"
          onPress={() => setOpen(false)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable
            accessibilityViewIsModal
            onPress={() => undefined}
            className="rounded-t-[32px] bg-white px-5 pb-10 pt-3"
          >
            <View className="mb-4 h-1.5 w-12 self-center rounded-full bg-slate-200" />
            <View className="flex-row items-center justify-between">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tháng trước"
                onPress={() => shift(-1)}
                className="size-12 items-center justify-center rounded-2xl bg-slate-100"
              >
                <Icon name="chevron-left" size={24} color={colors.ink} />
              </Pressable>
              <Text variant="heading" className="text-xl font-extrabold text-ink">
                Tháng {view.month + 1}, {view.year}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tháng sau"
                onPress={() => shift(1)}
                className="size-12 items-center justify-center rounded-2xl bg-slate-100"
              >
                <Icon name="chevron-right" size={24} color={colors.ink} />
              </Pressable>
            </View>

            <View className="mt-5 flex-row">
              {WEEKDAYS.map((day) => (
                <Text
                  key={day}
                  variant="label"
                  className={`flex-1 text-center font-bold ${day === "CN" ? "text-red-500" : "text-subtle"}`}
                >
                  {day}
                </Text>
              ))}
            </View>
            <View className="mt-2">
              {Array.from({ length: cells.length / 7 }, (_, week) => (
                <View key={week} className="flex-row">
                  {cells.slice(week * 7, week * 7 + 7).map((day, column) => {
                    if (!day)
                      return <View key={`empty-${column}`} className="h-14 flex-1" />;
                    const key = toKey(view.year, view.month, day);
                    const selected = key === value;
                    const isToday = key === today;
                    const marked = markedDays?.has(key);
                    return (
                      <View key={key} className="h-14 flex-1 items-center justify-center">
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={formatDayKey(key)}
                          accessibilityState={{ selected }}
                          onPress={() => pick(key)}
                          className={`size-12 items-center justify-center rounded-2xl ${selected ? "bg-brand-600" : isToday ? "bg-brand-50" : ""}`}
                        >
                          <Text
                            variant="lead"
                            className={`font-bold ${selected ? "text-white" : isToday ? "text-brand-700" : column === 6 ? "text-red-500" : "text-ink"}`}
                          >
                            {day}
                          </Text>
                          <View
                            className={`mt-0.5 size-1.5 rounded-full ${marked ? (selected ? "bg-white" : "bg-brand-500") : "bg-transparent"}`}
                          />
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>

            <View className="mt-4 flex-row gap-3">
              <Pressable
                accessibilityRole="button"
                onPress={() => pick(today)}
                className="min-h-12 flex-1 items-center justify-center rounded-2xl bg-brand-50"
              >
                <Text variant="label" className="font-bold text-brand-700">
                  Hôm nay
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => pick("")}
                className="min-h-12 flex-1 items-center justify-center rounded-2xl bg-slate-100"
              >
                <Text variant="label" className="font-bold text-ink">
                  Tất cả ngày
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
