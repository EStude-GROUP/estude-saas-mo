import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppText as Text } from "@/components/ui/Typography";
import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { AppCard } from "@/components/ui/AppCard";
import { ScreenState } from "@/components/ui/ScreenState";
import { useAuth } from "@/features/auth/context/AuthContext";
import { assignmentApi } from "@/features/learning/api/assignment-api";
import { calendarApi } from "@/features/learning/api/calendar-api";
import { colors } from "@/theme/colors";
import type { StudentAssignmentDetail } from "@/types/assignment";
import type { CalendarEvent, CalendarResponse } from "@/types/calendar";

const defaultZone =
  process.env.EXPO_PUBLIC_CALENDAR_TIME_ZONE || "Asia/Ho_Chi_Minh";
const statusLabels: Record<string, string> = {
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
function dayKey(value: Date, zone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(value)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}
function bounds(month: string) {
  const [year, number] = month.split("-").map(Number);
  return {
    from: `${month}-01`,
    to: `${month}-${String(new Date(Date.UTC(year, number, 0)).getUTCDate()).padStart(2, "0")}`,
  };
}
function moveMonth(month: string, offset: number) {
  const [year, number] = month.split("-").map(Number);
  const value = new Date(Date.UTC(year, number - 1 + offset, 1));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`;
}
function includesDay(event: CalendarEvent, day: string, zone: string) {
  const start = dayKey(new Date(event.startAt), zone);
  const end = event.endAt
    ? dayKey(new Date(new Date(event.endAt).getTime() - 1), zone)
    : start;
  return start <= day && day <= end;
}
function displayTime(value: string, zone: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: zone,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function CalendarScreen({
  onOpenExam,
}: {
  onOpenExam: (id: string) => void;
}) {
  const { user, accessToken } = useAuth();
  const [month, setMonth] = useState(() =>
    dayKey(new Date(), defaultZone).slice(0, 7),
  );
  const [selectedDay, setSelectedDay] = useState(() =>
    dayKey(new Date(), defaultZone),
  );
  const [response, setResponse] = useState<CalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [assignmentId, setAssignmentId] = useState<string | null>(null);
  const [detail, setDetail] = useState<StudentAssignmentDetail | null>(null);
  const [detailError, setDetailError] = useState("");
  const zone = response?.timeZone ?? defaultZone;
  const range = bounds(month);
  useEffect(() => {
    if (!accessToken || user?.role !== "STUDENT") return;
    let active = true;
    setLoading(true);
    setError("");
    void calendarApi
      .range(accessToken, range.from, range.to)
      .then((value) => {
        if (active) setResponse(value);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : "Không thể tải lịch",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, range.from, range.to, user?.role]);
  useEffect(() => {
    if (!assignmentId || !accessToken) return;
    let active = true;
    setDetail(null);
    setDetailError("");
    void assignmentApi
      .detail(accessToken, assignmentId)
      .then((value) => {
        if (active) setDetail(value);
      })
      .catch((cause: unknown) => {
        if (active)
          setDetailError(
            cause instanceof Error ? cause.message : "Không thể mở bài tập",
          );
      });
    return () => {
      active = false;
    };
  }, [assignmentId, accessToken]);
  if (!accessToken || user?.role !== "STUDENT") return null;
  if (assignmentId)
    return (
      <Screen scrollable className="pb-32 pt-4">
        <Pressable
          onPress={() => setAssignmentId(null)}
          className="mb-4 flex-row items-center gap-2"
        >
          <Feather name="arrow-left" size={18} color={colors.brand[700]} />
          <Text className="font-bold text-brand-700">Trở lại lịch</Text>
        </Pressable>
        {detailError ? (
          <ScreenState
            icon="alert-circle"
            title="Không thể mở bài tập"
            message={detailError}
          />
        ) : !detail ? (
          <ScreenState loading />
        ) : (
          <>
            <AppHeader
              eyebrow="Bài tập được giao"
              title={detail.assignment.title}
            />
            <AppCard className="mt-5 p-5">
              <Text className="text-sm text-muted">
                Mở từ:{" "}
                {detail.assignment.availableFrom
                  ? displayTime(detail.assignment.availableFrom, zone)
                  : "Ngay khi công bố"}
              </Text>
              <Text className="mt-2 text-sm text-muted">
                Hạn nộp:{" "}
                {detail.assignment.dueAt
                  ? displayTime(detail.assignment.dueAt, zone)
                  : "Không có"}
              </Text>
              {detail.window === "NOT_OPEN" ? (
                <Text className="mt-4 font-semibold text-amber-700">
                  Bài tập chưa mở; nội dung và nộp bài sẽ khả dụng sau thời điểm
                  mở.
                </Text>
              ) : (
                <>
                  <Text className="mt-4 text-base leading-6 text-ink">
                    {detail.assignment.description}
                  </Text>
                  <Text className="mt-3 text-base leading-6 text-ink">
                    {detail.assignment.instructions}
                  </Text>
                </>
              )}
              {detail.canSubmit ? (
                <Text className="mt-4 text-sm text-brand-700">
                  Bài đang nhận nộp. Chức năng nộp bài trên Mobile chưa có; hãy
                  mở Estude Web để nộp.
                </Text>
              ) : null}
            </AppCard>
          </>
        )}
      </Screen>
    );
  const days = Array.from(
    { length: Number(range.to.slice(-2)) },
    (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`,
  );
  const events = (response?.events ?? []).filter((event) =>
    includesDay(event, selectedDay, zone),
  );
  function changeMonth(offset: number) {
    const next = moveMonth(month, offset);
    setMonth(next);
    setSelectedDay(`${next}-01`);
  }
  return (
    <Screen scrollable className="pb-32 pt-4">
      <AppHeader eyebrow="Calendar" title="Lịch học tập" />
      <Text className="mt-2 text-sm text-muted">
        Hạn bài tập và lịch kiểm tra · {zone}
      </Text>
      <View className="mt-6 flex-row items-center justify-between">
        <Pressable
          onPress={() => changeMonth(-1)}
          accessibilityLabel="Tháng trước"
          className="rounded-xl bg-white p-3"
        >
          <Feather name="chevron-left" size={18} color={colors.ink} />
        </Pressable>
        <Text className="text-lg font-extrabold text-ink">
          Tháng {month.slice(5)}/{month.slice(0, 4)}
        </Text>
        <Pressable
          onPress={() => changeMonth(1)}
          accessibilityLabel="Tháng sau"
          className="rounded-xl bg-white p-3"
        >
          <Feather name="chevron-right" size={18} color={colors.ink} />
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mx-5 mt-4"
        contentContainerClassName="gap-2 px-5"
      >
        {days.map((day) => {
          const count = (response?.events ?? []).filter((event) =>
            includesDay(event, day, zone),
          ).length;
          return (
            <Pressable
              key={day}
              onPress={() => setSelectedDay(day)}
              accessibilityRole="button"
              accessibilityLabel={`${day}, ${count} mục`}
              accessibilityState={{ selected: day === selectedDay }}
              className={`min-h-16 min-w-14 items-center justify-center rounded-2xl ${day === selectedDay ? "bg-brand-600" : "bg-white"}`}
            >
              <Text
                className={`font-extrabold ${day === selectedDay ? "text-white" : "text-ink"}`}
              >
                {day.slice(-2)}
              </Text>
              {count ? (
                <Text
                  className={`text-xs ${day === selectedDay ? "text-white" : "text-brand-700"}`}
                >
                  {count} mục
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <Text className="mt-7 text-lg font-extrabold text-ink">
        {selectedDay.split("-").reverse().join("/")}
      </Text>
      {loading ? (
        <View className="mt-4">
          <ScreenState loading />
        </View>
      ) : null}
      {error ? (
        <View className="mt-4">
          <ScreenState
            icon="wifi-off"
            title="Không thể tải lịch"
            message={error}
          />
        </View>
      ) : null}
      {!loading && !error && !events.length ? (
        <View className="mt-4">
          <ScreenState
            icon="calendar"
            title="Không có mục nào"
            message="Ngày này chưa có hạn bài tập hoặc bài kiểm tra."
          />
        </View>
      ) : null}
      {!loading && !error ? (
        <View className="mt-4 gap-3">
          {events.map((event) => (
            <Pressable
              key={`${event.type}:${event.sourceId}`}
              onPress={() =>
                event.type === "EXAM"
                  ? onOpenExam(event.sourceId)
                  : setAssignmentId(event.sourceId)
              }
              accessibilityRole="button"
            >
              <AppCard className="p-4">
                <View className="flex-row items-start gap-3">
                  <Feather
                    name={event.type === "EXAM" ? "edit-3" : "file-text"}
                    size={20}
                    color={colors.brand[700]}
                  />
                  <View className="flex-1">
                    <Text className="text-xs font-bold text-muted">
                      {event.subject.name} · {event.schoolClass.code}
                    </Text>
                    <Text className="mt-1 text-base font-extrabold text-ink">
                      {event.title}
                    </Text>
                    <Text className="mt-2 text-sm text-muted">
                      {event.type === "EXAM" && event.endAt
                        ? `${displayTime(event.startAt, zone)} – ${displayTime(event.endAt, zone)}`
                        : displayTime(event.startAt, zone)}
                    </Text>
                    <Text className="mt-1 text-xs font-bold text-brand-700">
                      {statusLabels[event.status] ?? event.status}
                    </Text>
                  </View>
                  <Feather
                    name="chevron-right"
                    size={16}
                    color={colors.subtle}
                  />
                </View>
              </AppCard>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
