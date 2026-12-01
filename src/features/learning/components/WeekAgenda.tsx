import { useMemo, useRef, useState } from "react";
import { ActivityIndicator, PanResponder, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { AppText as Text } from "@/components/ui/Typography";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import { calendarApi } from "@/features/learning/api/calendar-api";
import {
  calendarDay,
  calendarEventTime,
  calendarTime,
  calendarWeek,
  calendarZone,
  shiftCalendarWeek,
} from "@/features/learning/calendar-view";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type { CalendarEvent } from "@/types/calendar";

const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const statuses: Record<string, { label: string; className: string }> = {
  UPCOMING: { label: "Sắp mở", className: "bg-slate-100 text-muted" },
  OPEN: { label: "Đang mở", className: "bg-brand-50 text-brand-700" },
  OVERDUE: { label: "Quá hạn", className: "bg-red-50 text-red-700" },
  CLOSED: { label: "Đã khóa", className: "bg-slate-100 text-muted" },
  SUBMITTED: { label: "Đã nộp", className: "bg-emerald-50 text-emerald-700" },
  EXCUSED: { label: "Được miễn", className: "bg-slate-100 text-muted" },
  IN_PROGRESS: { label: "Đang làm", className: "bg-amber-50 text-amber-700" },
  FINALIZED: { label: "Hoàn tất", className: "bg-emerald-50 text-emerald-700" },
  ENDED: { label: "Đã kết thúc", className: "bg-slate-100 text-muted" },
};
export const examColor = "#7c3aed";
export const assignmentColor = "#d97706";
const shortDate = (day: string) => day.slice(5).split("-").reverse().join("/");
export const eventKey = (event: CalendarEvent) => `${event.type}:${event.sourceId}`;

/**
 * Phone-sized week view for the dashboard: a 7-day strip that always fits the
 * screen, plus a readable list of the selected day's deadlines and exams.
 */
export function WeekAgenda({
  accessToken,
  onOpenCalendar,
  onOpenEvent,
  refreshKey = 0,
}: {
  accessToken: string;
  onOpenCalendar?: () => void;
  onOpenEvent: (event: CalendarEvent) => void;
  /** Change to reload the week, e.g. on pull-to-refresh. */
  refreshKey?: number;
}) {
  const { primary, onPrimary } = useSchoolTheme();
  const [selectedDay, setSelectedDay] = useState(() =>
    calendarDay(new Date(), calendarZone),
  );
  const { from, to, days } = calendarWeek(selectedDay);
  const calendar = useAsyncData(
    () => calendarApi.range(accessToken, from, to),
    [accessToken, from, to, refreshKey],
  );
  const zone = calendar.data?.timeZone ?? calendarZone;
  const today = calendarDay(new Date(), zone);
  const isCurrentWeek = from === calendarWeek(today).from;

  const byDay = useMemo(
    () =>
      new Map(
        days.map((day) => [
          day,
          (calendar.data?.events ?? [])
            .filter((event) => calendarEventTime(event, day, zone) !== null)
            .sort((a, b) =>
              (calendarEventTime(a, day, zone) ?? "").localeCompare(
                calendarEventTime(b, day, zone) ?? "",
              ),
            ),
        ]),
      ),
    // days is derived from `from`
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [calendar.data, from, zone],
  );
  const weekHasEvents = Boolean(calendar.data?.events.length);
  const selectedEvents = byDay.get(selectedDay) ?? [];

  // Today is empty but later days this week are not: show what is coming up.
  const upcoming = useMemo(() => {
    if (selectedDay !== today || selectedEvents.length) return [];
    const seen = new Set<string>();
    return days
      .filter((day) => day > today)
      .flatMap((day) => (byDay.get(day) ?? []).map((event) => ({ day, event })))
      .filter(({ event }) => {
        if (seen.has(eventKey(event))) return false;
        seen.add(eventKey(event));
        return true;
      })
      .slice(0, 4);
  }, [byDay, days, selectedDay, selectedEvents.length, today]);

  function changeWeek(amount: number) {
    const next = shiftCalendarWeek(selectedDay, amount);
    const nextWeek = calendarWeek(next);
    setSelectedDay(nextWeek.days.includes(today) ? today : nextWeek.from);
  }
  const changeWeekRef = useRef(changeWeek);
  changeWeekRef.current = changeWeek;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -50) changeWeekRef.current(1);
          else if (g.dx > 50) changeWeekRef.current(-1);
        },
      }),
    [],
  );

  return (
    <View className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
      <View className="px-4 pt-4">
        <View className="flex-row items-center justify-between gap-3">
          <Text variant="heading" className="text-ink">
            {isCurrentWeek ? "Lịch tuần này" : "Lịch tuần"}
          </Text>
          {onOpenCalendar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mở lịch học tập"
              hitSlop={8}
              onPress={onOpenCalendar}
              className="flex-row items-center gap-0.5 py-1"
            >
              <Text variant="label" className="text-brand-600">
                Mở lịch
              </Text>
              <Icon name="chevron-right" size={16} color={primary} />
            </Pressable>
          ) : null}
        </View>
        <View className="mt-1 flex-row items-center gap-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tuần trước"
            hitSlop={6}
            onPress={() => changeWeek(-1)}
            className="size-8 items-center justify-center rounded-full active:bg-slate-100"
          >
            <Icon name="chevron-left" size={18} color={colors.muted} />
          </Pressable>
          <Text variant="label" className="font-medium text-muted">
            {shortDate(from)} – {shortDate(to)}/{to.slice(0, 4)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tuần sau"
            hitSlop={6}
            onPress={() => changeWeek(1)}
            className="size-8 items-center justify-center rounded-full active:bg-slate-100"
          >
            <Icon name="chevron-right" size={18} color={colors.muted} />
          </Pressable>
          {!isCurrentWeek ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={6}
              onPress={() => setSelectedDay(today)}
              className="ml-auto rounded-full bg-brand-50 px-3 py-1"
            >
              <Text variant="caption" className="font-semibold text-brand-700">
                Về tuần này
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View className="mt-2 flex-row px-2" {...swipe.panHandlers}>
        {days.map((day, index) => {
          const isToday = day === today;
          const selected = day === selectedDay;
          const events = byDay.get(day) ?? [];
          const hasExam = events.some((event) => event.type === "EXAM");
          const hasAssignment = events.some((event) => event.type !== "EXAM");
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${weekdays[index]} ${shortDate(day)}, ${events.length} mục${isToday ? ", hôm nay" : ""}`}
              accessibilityState={{ selected }}
              onPress={() => setSelectedDay(day)}
              className="flex-1 items-center px-0.5"
            >
              <View
                className={`w-full items-center rounded-2xl border py-2 ${
                  isToday
                    ? "border-brand-600 bg-brand-600"
                    : selected
                      ? "border-brand-600 bg-brand-50"
                      : "border-transparent"
                }`}
              >
                <Text
                  variant="caption"
                  className={`font-semibold ${isToday ? "text-white/80" : "text-muted"}`}
                  style={isToday ? { color: onPrimary } : undefined}
                >
                  {weekdays[index]}
                </Text>
                <Text
                  variant="body"
                  className={`mt-0.5 font-bold ${isToday ? "" : selected ? "text-brand-700" : "text-ink"}`}
                  style={isToday ? { color: onPrimary } : undefined}
                >
                  {Number(day.slice(-2))}
                </Text>
                <View className="mt-1 h-1.5 flex-row gap-1">
                  {hasExam ? (
                    <View
                      className="size-1.5 rounded-full"
                      style={{
                        backgroundColor: isToday ? onPrimary : examColor,
                      }}
                    />
                  ) : null}
                  {hasAssignment ? (
                    <View
                      className="size-1.5 rounded-full"
                      style={{
                        backgroundColor: isToday ? onPrimary : assignmentColor,
                      }}
                    />
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View className="mt-2 border-t border-line px-4 pb-2 pt-3">
        {calendar.isLoading ? (
          <View className="flex-row items-center gap-2 py-3">
            <ActivityIndicator size="small" color={primary} />
            <Text variant="caption" className="text-muted">
              Đang tải lịch...
            </Text>
          </View>
        ) : calendar.error ? (
          <View className="flex-row items-center gap-3 py-3">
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
          <>
            <Text
              variant="caption"
              className="mb-1 font-semibold uppercase tracking-wide text-muted"
            >
              {selectedDay === today
                ? "Hôm nay"
                : `${weekdays[days.indexOf(selectedDay)]}, ${shortDate(selectedDay)}`}
            </Text>
            {selectedEvents.map((event, index) => (
              <EventRow
                key={eventKey(event)}
                event={event}
                time={calendarEventTime(event, selectedDay, zone)}
                zone={zone}
                divider={index > 0}
                onPress={() => onOpenEvent(event)}
              />
            ))}
          </>
        ) : upcoming.length ? (
          <>
            <Text
              variant="caption"
              className="font-semibold uppercase tracking-wide text-muted"
            >
              Hôm nay trống · Sắp tới trong tuần
            </Text>
            {upcoming.map(({ day, event }, index) => (
              <EventRow
                key={eventKey(event)}
                event={event}
                time={`${weekdays[days.indexOf(day)]} ${shortDate(day)} · ${calendarEventTime(event, day, zone) ?? ""}`}
                zone={zone}
                divider={index > 0}
                onPress={() => onOpenEvent(event)}
              />
            ))}
          </>
        ) : (
          <View className="flex-row items-center gap-2 py-3">
            <Icon name="sun" size={16} color={colors.subtle} />
            <Text variant="caption" className="flex-1 text-muted">
              {weekHasEvents
                ? "Không có hạn nào trong ngày này."
                : "Tuần này chưa có hạn bài tập hoặc bài kiểm tra."}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function EventRow({
  event,
  time,
  zone,
  divider,
  onPress,
}: {
  event: CalendarEvent;
  time: string | null;
  zone: string;
  divider: boolean;
  onPress: () => void;
}) {
  const exam = event.type === "EXAM";
  const status = statuses[event.status] ?? {
    label: event.status,
    className: "bg-slate-100 text-muted",
  };
  const end =
    exam && event.endAt ? ` – ${calendarTime(event.endAt, zone)}` : "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${exam ? "Bài kiểm tra" : "Hạn bài tập"} ${event.title}, ${status.label}`}
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3 active:opacity-70 ${divider ? "border-t border-line" : ""}`}
    >
      <View
        className="w-1 self-stretch rounded-full"
        style={{ backgroundColor: exam ? examColor : assignmentColor }}
      />
      <View className="min-w-0 flex-1">
        <Text
          variant="body"
          className="font-semibold text-ink"
          numberOfLines={1}
        >
          {event.title}
        </Text>
        <Text variant="caption" className="mt-0.5 text-muted" numberOfLines={1}>
          {exam ? "Kiểm tra" : "Hạn nộp"} · {event.subject.name} ·{" "}
          {event.schoolClass.code}
          {time ? ` · ${time}${end}` : ""}
        </Text>
      </View>
      <View
        className={`rounded-full px-2.5 py-1 ${status.className.split(" ")[0]}`}
      >
        <Text
          variant="caption"
          className={`font-semibold ${status.className.split(" ")[1]}`}
        >
          {status.label}
        </Text>
      </View>
    </Pressable>
  );
}
