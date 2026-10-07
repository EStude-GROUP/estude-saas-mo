import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppText as Text } from "@/components/ui/Typography";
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
import { CalendarScrollArea } from "@/features/learning/components/CalendarScrollArea";
import { MonthYearPicker } from "@/features/learning/components/MonthYearPicker";

const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const dayColumnWidth = 90;
const statuses: Record<string, string> = {
  UPCOMING: "Sắp mở",
  OPEN: "Đang mở",
  OVERDUE: "Quá hạn · còn nhận nộp",
  CLOSED: "Đã khóa",
  SUBMITTED: "Đã nộp",
  EXCUSED: "Được miễn",
  IN_PROGRESS: "Đang làm",
  FINALIZED: "Đã hoàn tất",
  ENDED: "Đã kết thúc",
};
const shortDate = (day: string) => day.slice(5).split("-").reverse().join("/");

export function WeeklyCalendar({
  accessToken,
  onOpenCalendar,
  onOpenEvent,
}: {
  accessToken: string;
  onOpenCalendar?: () => void;
  onOpenEvent: (event: CalendarEvent) => void;
}) {
  const [selectedDay, setSelectedDay] = useState(() =>
    calendarDay(new Date(), calendarZone),
  );
  const { from, to, days } = calendarWeek(selectedDay);
  const calendar = useAsyncData(
    () => calendarApi.range(accessToken, from, to),
    [accessToken, from, to],
  );
  const zone = calendar.data?.timeZone ?? calendarZone;
  const today = calendarDay(new Date(), zone);
  const dailyEvents = useMemo(
    () =>
      new Map(
        calendarWeek(from).days.map((day) => [
          day,
          (calendar.data?.events ?? []).filter(
            (event) => calendarEventTime(event, day, zone) !== null,
          ),
        ]),
      ),
    [calendar.data, from, zone],
  );
  function changeWeek(amount: number) {
    setSelectedDay(shiftCalendarWeek(selectedDay, amount));
  }

  return (
    <View className="overflow-hidden rounded-2xl border border-line bg-white">
      <View className="border-b border-line p-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-1">
            <Text className="text-sm font-extrabold text-ink">
              Lịch học tập tuần
            </Text>
            <Text className="mt-1 text-xs text-muted">
              Hạn bài tập và bài kiểm tra
            </Text>
            {onOpenCalendar ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mở lịch học tập"
                onPress={onOpenCalendar}
                className="mt-2 min-h-10 flex-row items-center gap-1 self-start rounded-lg border border-line px-2"
              >
                <Text className="text-xs font-semibold text-brand-700">
                  Mở lịch
                </Text>
                <Feather
                  name="chevron-right"
                  size={14}
                  color={colors.brand[700]}
                />
              </Pressable>
            ) : null}
          </View>
        </View>
        <View className="mt-2 flex-row items-center justify-between">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tuần trước"
            onPress={() => changeWeek(-1)}
            className="size-8 items-center justify-center"
          >
            <Feather name="chevron-left" size={16} color={colors.muted} />
          </Pressable>
          <MonthYearPicker
            month={selectedDay.slice(0, 7)}
            label={`${shortDate(from)}${from.slice(0, 4) !== to.slice(0, 4) ? `/${from.slice(0, 4)}` : ""} – ${shortDate(to)}/${to.slice(0, 4)}`}
            onChange={(next) => setSelectedDay(`${next}-01`)}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tuần sau"
            onPress={() => changeWeek(1)}
            className="size-8 items-center justify-center"
          >
            <Feather name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
        </View>
        {from !== calendarWeek(today).from ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Về tuần hiện tại"
            onPress={() => setSelectedDay(today)}
            className="mt-1 min-h-8 justify-center self-center px-3"
          >
            <Text className="text-xs font-semibold text-brand-700">
              Tuần hiện tại
            </Text>
          </Pressable>
        ) : null}
      </View>
      {calendar.isLoading ? (
        <View className="h-64 items-center justify-center gap-2">
          <ActivityIndicator color={colors.brand[600]} />
          <Text className="text-xs text-muted">Đang tải lịch...</Text>
        </View>
      ) : calendar.error ? (
        <View className="items-center gap-3 p-5">
          <Text accessibilityRole="alert" className="text-sm text-danger">
            {calendar.error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void calendar.reload()}
            className="min-h-10 justify-center rounded-lg bg-brand-50 px-4"
          >
            <Text className="text-xs font-bold text-brand-700">Thử lại</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <CalendarScrollArea width={dayColumnWidth * weekdays.length}>
            {/* React Native replaces the style of the direct sticky child. */}
            <View>
              <View
                style={styles.row}
                className="border-b border-line bg-slate-50"
              >
                {days.map((day, index) => (
                  <Pressable
                    key={day}
                    style={styles.dayColumn}
                    accessibilityRole="button"
                    accessibilityLabel={`${day}, ${dailyEvents.get(day)?.length ?? 0} mục${day === today ? ", hôm nay" : ""}`}
                    accessibilityState={{ selected: day === selectedDay }}
                    onPress={() => setSelectedDay(day)}
                    className={`items-center gap-1 border-r border-line px-2 py-2 ${day === selectedDay ? "bg-brand-50" : ""}`}
                  >
                    <Text className="text-xs font-semibold text-muted">
                      {weekdays[index]}
                    </Text>
                    <View
                      className={`size-7 items-center justify-center rounded-full ${day === today ? "bg-brand-600" : ""}`}
                    >
                      <Text
                        className={`text-xs font-semibold ${day === today ? "text-white" : "text-ink"}`}
                      >
                        {Number(day.slice(-2))}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.row} className="border-b border-line">
              {days.map((day) => (
                <View
                  key={day}
                  style={styles.dayColumn}
                  className={`min-h-[260px] gap-1 border-r border-line p-1.5 ${day === selectedDay ? "bg-slate-100" : "bg-white"}`}
                >
                  {(dailyEvents.get(day) ?? []).map((event) => (
                    <Pressable
                      key={`${event.type}:${event.sourceId}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${event.title}, ${shortDate(day)}, ${statuses[event.status] ?? event.status}`}
                      onPress={() => onOpenEvent(event)}
                      className={`gap-1 rounded-lg border p-2 ${event.type === "EXAM" ? "border-violet-200 bg-violet-50" : "border-amber-200 bg-amber-50"}`}
                    >
                      <Text
                        className={`text-[10px] font-extrabold ${event.type === "EXAM" ? "text-violet-700" : "text-amber-700"}`}
                      >
                        {event.title}
                      </Text>
                      <Text className="text-[9px] text-muted">
                        {event.subject.name} · {event.schoolClass.code}
                      </Text>
                      <Text className="text-[9px] text-muted">
                        {event.type === "EXAM" ? "Bài kiểm tra" : "Hạn bài tập"}{" "}
                        · {calendarTime(event.startAt, zone)}
                        {event.type === "EXAM" && event.endAt
                          ? ` – ${shortDate(calendarDay(new Date(event.endAt), zone))} ${calendarTime(event.endAt, zone)}`
                          : ""}
                      </Text>
                      <Text className="text-[9px] font-semibold text-muted">
                        {statuses[event.status] ?? event.status}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
          </CalendarScrollArea>
          {!calendar.data?.events.length ? (
            <Text className="px-3 pt-2 text-[11px] text-muted">
              Tuần này chưa có hạn bài tập hoặc bài kiểm tra.
            </Text>
          ) : null}
        </>
      )}
      <View className="flex-row items-center gap-1.5 px-3 py-2">
        <Feather name="move" size={12} color={colors.subtle} />
        <Text className="text-[10px] text-subtle">
          Vuốt ngang xem các ngày · vuốt dọc xem các sự kiện
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  dayColumn: { width: dayColumnWidth },
});
