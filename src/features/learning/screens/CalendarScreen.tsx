import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  PanResponder,
  Pressable,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/components/layout/Screen";
import { Icon } from "@/components/ui/Icon";
import { BackButton } from "@/components/ui/BackButton";
import { AppText as Text } from "@/components/ui/Typography";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import { useAuth } from "@/features/auth/context/AuthContext";
import { calendarApi } from "@/features/learning/api/calendar-api";
import {
  calendarDay,
  calendarEventTime,
  calendarMonth,
  calendarZone,
  shiftCalendarMonth,
  shiftCalendarWeek,
  calendarWeek,
} from "@/features/learning/calendar-view";
import {
  EventRow,
  assignmentColor,
  eventKey,
  examColor,
} from "@/features/learning/components/WeekAgenda";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type { CalendarEvent } from "@/types/calendar";

const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const weekdayNames = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

function dayTitle(day: string, today: string) {
  const weekday = weekdayNames[new Date(`${day}T12:00:00Z`).getUTCDay()];
  const date = day.slice(5).split("-").reverse().join("/");
  return day === today
    ? `Hôm nay · ${weekday}, ${date}`
    : `${weekday}, ${date}`;
}

type Filter = "ALL" | "EXAM" | "ASSIGNMENT";
const filters: Array<{ id: Filter; label: string }> = [
  { id: "ALL", label: "Tất cả" },
  { id: "EXAM", label: "Bài kiểm tra" },
  { id: "ASSIGNMENT", label: "Bài tập" },
];
const matches = (filter: Filter) => (event: CalendarEvent) =>
  filter === "ALL" || (filter === "EXAM") === (event.type === "EXAM");

function timeLeft(event: CalendarEvent, now: number) {
  const start = Date.parse(event.startAt);
  const end = event.endAt ? Date.parse(event.endAt) : start;
  if (start <= now && now < end) return "Đang diễn ra";
  const minutes = Math.max(0, Math.round((start - now) / 60_000));
  if (minutes < 60) return `còn ${minutes} phút`;
  if (minutes < 24 * 60) return `còn ${Math.round(minutes / 60)} giờ`;
  return `còn ${Math.round(minutes / (24 * 60))} ngày`;
}

/** Month view with a summary header, type filter and an upcoming timeline. */
export function CalendarScreen({
  onOpenExam,
  onOpenAssignment,
  onBack,
}: {
  onBack?: () => void;
  onOpenExam: (id: string) => void;
  onOpenAssignment: (id: string) => void;
}) {
  const { user, accessToken } = useAuth();
  const { primary, onPrimary } = useSchoolTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [selectedDay, setSelectedDay] = useState(() =>
    calendarDay(new Date(), calendarZone),
  );
  const month = selectedDay.slice(0, 7);
  const { from, to, weeks } = calendarMonth(month);
  // The next ~30 days, independent of the month on screen.
  const startDay = calendarDay(new Date(), calendarZone);
  const horizon = shiftCalendarWeek(startDay, 5);
  // One loader for both ranges so they always settle together.
  const loaded = useAsyncData(async () => {
      const monthRange = await calendarApi.range(accessToken ?? "", from, to);
      const aheadRange = await calendarApi.range(
      accessToken ?? "",
      startDay,
      horizon,
    );
      return { month: monthRange, ahead: aheadRange };
  }, [accessToken, from, to, startDay, horizon]);
  const calendar = {
    data: loaded.data?.month ?? null,
    isLoading: loaded.isLoading,
    error: loaded.error,
    reload: loaded.reload,
  };
  const ahead = {
    data: loaded.data?.ahead ?? null,
    isLoading: loaded.isLoading,
  };
  const zone = calendar.data?.timeZone ?? ahead.data?.timeZone ?? calendarZone;
  const today = calendarDay(new Date(), zone);
  const now = Date.now();
  const keep = matches(filter);

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const day of weeks.flat()) {
      if (!day) continue;
      map.set(
        day,
        (calendar.data?.events ?? [])
          .filter(keep)
          .filter((event) => calendarEventTime(event, day, zone) !== null)
          .sort((a, b) =>
            (calendarEventTime(a, day, zone) ?? "").localeCompare(
              calendarEventTime(b, day, zone) ?? "",
            ),
          ),
      );
    }
    return map;
    // weeks derive from `month`; keep from `filter`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendar.data, month, zone, filter]);
  const selectedEvents = byDay.get(selectedDay) ?? [];

  // Upcoming = not finished yet, within the horizon, de-duplicated.
  const upcomingAll = useMemo(() => {
    const seen = new Set<string>();
    return (ahead.data?.events ?? [])
      .filter((event) => {
        const end = event.endAt
          ? Date.parse(event.endAt)
          : Date.parse(event.startAt);
        if (end < now || seen.has(eventKey(event))) return false;
        seen.add(eventKey(event));
        return true;
      })
      .sort((a, b) => a.startAt.localeCompare(b.startAt));
    // `now` changes every render; recompute only when data changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ahead.data]);
  const weekEnd = calendarWeek(today).to;
  const stats = [
    {
      value: upcomingAll.filter(
        (event) => calendarDay(new Date(event.startAt), zone) <= weekEnd,
      ).length,
      label: "Trong tuần",
    },
    {
      value: upcomingAll.filter((event) => event.type === "EXAM").length,
      label: "Bài kiểm tra",
    },
    {
      value: upcomingAll.filter((event) => event.type !== "EXAM").length,
      label: "Hạn nộp",
    },
  ];
  const next = upcomingAll[0];
  const timeline = upcomingAll.filter(keep).slice(0, 8);
  const groups: Array<{ day: string; events: CalendarEvent[] }> = [];
  for (const event of timeline) {
    const day = calendarDay(new Date(event.startAt), zone);
    const group = groups.at(-1);
    if (group?.day === day) group.events.push(event);
    else groups.push({ day, events: [event] });
  }

  function changeMonth(amount: number) {
    const target = shiftCalendarMonth(month, amount);
    setSelectedDay(today.startsWith(target) ? today : `${target}-01`);
  }
  const changeMonthRef = useRef(changeMonth);
  changeMonthRef.current = changeMonth;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -50) changeMonthRef.current(1);
          else if (g.dx > 50) changeMonthRef.current(-1);
        },
      }),
    [],
  );

  if (!accessToken || user?.role !== "STUDENT") return null;
  const [year, monthNumber] = month.split("-").map(Number);
  const isCurrentMonth = today.startsWith(month);

  function openEvent(event: CalendarEvent) {
    if (event.type === "EXAM") onOpenExam(event.sourceId);
    else onOpenAssignment(event.sourceId);
  }

  return (
    <Screen scrollable className="pb-36 pt-4">
      {/* School-colour hero with a short summary, as on the home screen. */}
      <View className="-mx-5 -mt-4 overflow-hidden rounded-b-[32px] bg-brand-700 px-5 pb-16 pt-5">
        <View
          pointerEvents="none"
          className="absolute -right-14 -top-20 size-56 rounded-full bg-brand-500"
        />
        <View
          pointerEvents="none"
          className="absolute -bottom-12 -left-10 size-32 rounded-full bg-brand-600"
        />
        <View className="w-full max-w-3xl self-center">
          {onBack ? (
            <BackButton onPress={onBack} inverse className="mb-3" />
          ) : null}
          <Text variant="title" className="text-white">
            Lịch học tập
          </Text>
          <Text variant="label" className="mt-1 font-normal text-white/80">
            Bài kiểm tra và hạn nộp trong 30 ngày tới
          </Text>
          <View className="mt-4 flex-row gap-2">
            {stats.map((stat) => (
              <View
                key={stat.label}
                className="flex-1 rounded-2xl border border-white/20 bg-white/15 px-3 py-2.5"
              >
                <Text variant="title" className="text-white">
                  {ahead.data ? stat.value : "–"}
                </Text>
                <Text variant="caption" className="text-white/80">
                  {stat.label}
                </Text>
              </View>
            ))}
          </View>
          {false && next ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Tiếp theo: ${next.title}, ${timeLeft(next, now)}`}
              onPress={() => openEvent(next)}
              className="mt-3 flex-row items-center gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-sm active:opacity-90"
            >
              <View
                className="size-10 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: next.type === "EXAM" ? "#f3e8ff" : "#fef3c7",
                }}
              >
                <Icon
                  name={next.type === "EXAM" ? "edit-3" : "file-text"}
                  size={18}
                  color={next.type === "EXAM" ? examColor : assignmentColor}
                />
              </View>
              <View className="min-w-0 flex-1">
                <Text
                  variant="caption"
                  className="font-semibold uppercase tracking-wide text-muted"
                >
                  Tiếp theo
                </Text>
                <Text
                  variant="body"
                  className="font-semibold text-ink"
                  numberOfLines={1}
                >
                  {next.title}
                </Text>
              </View>
              <View className="rounded-full bg-brand-50 px-2.5 py-1">
                <Text variant="caption" className="font-bold text-brand-700">
                  {timeLeft(next, now)}
                </Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View className="w-full max-w-3xl self-center">
        <View className="-mt-11 overflow-hidden rounded-3xl border border-line bg-white px-3 pb-3 pt-3 shadow-lg">
          <View className="flex-row rounded-full bg-slate-100 p-1">
            {filters.map((item) => {
              const active = item.id === filter;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setFilter(item.id)}
                  className={`flex-1 items-center rounded-full py-2 ${active ? "bg-white" : ""}`}
                >
                  <Text
                    variant="caption"
                    className={
                      active
                        ? "font-bold text-brand-700"
                        : "font-semibold text-muted"
                    }
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="mt-3 flex-row items-center px-1">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tháng trước"
              hitSlop={6}
              onPress={() => changeMonth(-1)}
              className="size-9 items-center justify-center rounded-full active:bg-slate-100"
            >
              <Icon name="chevron-left" size={20} color={colors.muted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Tháng ${monthNumber}, ${year}. Chọn nhanh tháng khác`}
              onPress={() => setPickerOpen(true)}
              className="flex-1 flex-row items-center justify-center gap-1 rounded-full py-1 active:bg-slate-100"
            >
              <Text variant="heading" className="text-ink">
                Tháng {monthNumber}, {year}
              </Text>
              <Icon name="chevron-down" size={18} color={colors.muted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tháng sau"
              hitSlop={6}
              onPress={() => changeMonth(1)}
              className="size-9 items-center justify-center rounded-full active:bg-slate-100"
            >
              <Icon name="chevron-right" size={20} color={colors.muted} />
            </Pressable>
          </View>

          <View className="mt-2 flex-row">
            {weekdays.map((label) => (
              <Text
                key={label}
                variant="caption"
                className="flex-1 text-center font-semibold text-muted"
              >
                {label}
              </Text>
            ))}
          </View>

          <View className="mt-1" {...swipe.panHandlers}>
            {weeks.map((week, row) => (
              <View key={row} className="flex-row">
                {week.map((day, column) => {
                  if (!day)
                    return (
                      <View key={`blank-${row}-${column}`} className="flex-1" />
                    );
                  const events = byDay.get(day) ?? [];
                  const isToday = day === today;
                  const selected = day === selectedDay;
                  const hasExam = events.some((event) => event.type === "EXAM");
                  const hasAssignment = events.some(
                    (event) => event.type !== "EXAM",
                  );
                  return (
                    <Pressable
                      key={day}
                      accessibilityRole="button"
                      accessibilityLabel={`${dayTitle(day, today)}, ${events.length} mục`}
                      accessibilityState={{ selected }}
                      onPress={() => setSelectedDay(day)}
                      className="flex-1 items-center py-1"
                    >
                      <View
                        className={`h-12 w-11 items-center justify-center rounded-2xl border ${
                          isToday
                            ? "border-brand-600 bg-brand-600"
                            : selected
                              ? "border-brand-600 bg-brand-50"
                              : "border-transparent"
                        }`}
                      >
                        <Text
                          variant="body"
                          className={`font-semibold ${isToday ? "" : selected ? "text-brand-700" : day < today ? "text-subtle" : "text-ink"}`}
                          style={isToday ? { color: onPrimary } : undefined}
                        >
                          {Number(day.slice(-2))}
                        </Text>
                        <View className="mt-0.5 h-1.5 flex-row gap-1">
                          {hasExam ? (
                            <View
                              className="size-1.5 rounded-full"
                              style={{
                                backgroundColor: isToday
                                  ? onPrimary
                                  : examColor,
                              }}
                            />
                          ) : null}
                          {hasAssignment ? (
                            <View
                              className="size-1.5 rounded-full"
                              style={{
                                backgroundColor: isToday
                                  ? onPrimary
                                  : assignmentColor,
                              }}
                            />
                          ) : null}
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          <View className="mt-3 flex-row items-center gap-4 border-t border-line px-1 pt-3">
            <Legend color={examColor} label="Bài kiểm tra" />
            <Legend color={assignmentColor} label="Hạn bài tập" />
            <View className="flex-1" />
            {!isCurrentMonth ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={6}
                onPress={() => setSelectedDay(today)}
                className="rounded-full bg-brand-50 px-3 py-1"
              >
                <Text
                  variant="caption"
                  className="font-semibold text-brand-700"
                >
                  Hôm nay
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <SectionTitle>{dayTitle(selectedDay, today)}</SectionTitle>
        <View className="rounded-3xl border border-line bg-white px-4 py-1 shadow-sm">
          {calendar.isLoading ? (
            <View className="flex-row items-center gap-2 py-4">
              <ActivityIndicator size="small" color={primary} />
              <Text variant="caption" className="text-muted">
                Đang tải lịch...
              </Text>
            </View>
          ) : calendar.error ? (
            <View className="flex-row items-center gap-3 py-4">
              <Text
                accessibilityRole="alert"
                variant="caption"
                className="flex-1 text-red-700"
              >
                {calendar.error}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void calendar.reload()}
                className="rounded-full bg-brand-50 px-3 py-1.5"
              >
                <Text variant="caption" className="font-bold text-brand-700">
                  Thử lại
                </Text>
              </Pressable>
            </View>
          ) : selectedEvents.length ? (
            selectedEvents.map((event, index) => (
              <EventRow
                key={eventKey(event)}
                event={event}
                time={calendarEventTime(event, selectedDay, zone)}
                zone={zone}
                divider={index > 0}
                onPress={() => openEvent(event)}
              />
            ))
          ) : (
            <View className="flex-row items-center gap-3 py-4">
              <View className="size-9 items-center justify-center rounded-xl bg-slate-100">
                <Icon name="sun" size={17} color={colors.muted} />
              </View>
              <Text variant="label" className="flex-1 font-normal text-muted">
                Ngày này không có{" "}
                {filter === "EXAM"
                  ? "bài kiểm tra"
                  : filter === "ASSIGNMENT"
                    ? "hạn bài tập"
                    : "hạn bài tập hay bài kiểm tra"}
                .
              </Text>
            </View>
          )}
        </View>

      </View>
      <JumpPicker
        open={pickerOpen}
        month={month}
        today={today}
        onClose={() => setPickerOpen(false)}
        onPick={(day) => {
          setSelectedDay(day);
          setPickerOpen(false);
        }}
      />
    </Screen>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text
      variant="caption"
      className="mb-2 ml-1 mt-6 font-semibold uppercase tracking-wide text-muted"
    >
      {children}
    </Text>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View
        className="size-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      <Text variant="caption" className="text-muted">
        {label}
      </Text>
    </View>
  );
}

const monthLabels = Array.from({ length: 12 }, (_, i) => `Th ${i + 1}`);

/** Bottom sheet to jump far ahead (or back) without paging month by month. */
function JumpPicker({
  open,
  month,
  today,
  onClose,
  onPick,
}: {
  open: boolean;
  month: string;
  today: string;
  onClose: () => void;
  onPick: (day: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { primary } = useSchoolTheme();
  const [year, setYear] = useState(() => Number(month.slice(0, 4)));
  const shown = Number(month.slice(0, 4));
  const [lastOpen, setLastOpen] = useState(open);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) setYear(shown);
  }
  const todayMonth = today.slice(0, 7);
  const firstOf = (m: string) => (m === todayMonth ? today : `${m}-01`);
  const quick: Array<{
    label: string;
    icon: "sun" | "arrow-right" | "calendar" | "layers";
    day: string;
  }> = [
    { label: "Hôm nay", icon: "sun", day: today },
    {
      label: "Tuần sau",
      icon: "arrow-right",
      day: calendarWeek(shiftCalendarWeek(today, 1)).from,
    },
    {
      label: "Tháng sau",
      icon: "calendar",
      day: `${shiftCalendarMonth(todayMonth, 1)}-01`,
    },
    {
      label: "3 tháng tới",
      icon: "layers",
      day: `${shiftCalendarMonth(todayMonth, 3)}-01`,
    },
  ];

  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng"
          onPress={onClose}
          className="absolute inset-0 bg-black/40"
        />
        <View
          className="rounded-t-[32px] bg-canvas px-5"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
        >
          <View className="mt-3 h-1 w-10 self-center rounded-full bg-slate-300" />
          <View className="mt-4 flex-row items-center justify-between">
            <Text variant="title" className="text-ink">
              Đi tới
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              onPress={onClose}
              className="size-10 items-center justify-center rounded-full border border-line bg-white active:bg-slate-50"
            >
              <Icon name="x" size={19} />
            </Pressable>
          </View>

          <View className="mt-4 flex-row flex-wrap gap-2">
            {quick.map((item) => (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={() => onPick(item.day)}
                className="flex-row items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 active:bg-brand-50"
              >
                <Icon name={item.icon} size={15} color={primary} />
                <Text variant="label" className="text-ink">
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View className="mt-5 rounded-3xl border border-line bg-white p-3 shadow-sm">
            <View className="flex-row items-center justify-between px-1">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Năm trước"
                hitSlop={6}
                onPress={() => setYear((value) => value - 1)}
                className="size-9 items-center justify-center rounded-full active:bg-slate-100"
              >
                <Icon name="chevron-left" size={20} color={colors.muted} />
              </Pressable>
              <Text variant="heading" className="text-ink">
                {year}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Năm sau"
                hitSlop={6}
                onPress={() => setYear((value) => value + 1)}
                className="size-9 items-center justify-center rounded-full active:bg-slate-100"
              >
                <Icon name="chevron-right" size={20} color={colors.muted} />
              </Pressable>
            </View>
            <View className="mt-2 flex-row flex-wrap">
              {monthLabels.map((label, index) => {
                const value = `${year}-${String(index + 1).padStart(2, "0")}`;
                const selected = value === month;
                const current = value === todayMonth;
                return (
                  <View key={value} style={{ width: "25%" }} className="p-1">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Tháng ${index + 1}, ${year}`}
                      accessibilityState={{ selected }}
                      onPress={() => onPick(firstOf(value))}
                      className={`h-12 items-center justify-center rounded-2xl border ${
                        selected
                          ? "border-brand-600 bg-brand-600"
                          : current
                            ? "border-brand-600 bg-brand-50"
                            : "border-transparent bg-slate-50"
                      }`}
                    >
                      <Text
                        variant="label"
                        className={
                          selected
                            ? "text-white"
                            : current
                              ? "text-brand-700"
                              : "text-ink"
                        }
                      >
                        {label}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
