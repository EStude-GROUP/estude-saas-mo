import { Alert } from "@/lib/alert";
import { toast } from "@/lib/toast";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import {
  AppText as Text,
  AppTextInput as TextInput,
} from "@/components/ui/Typography";

import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { AppTextField } from "@/components/ui/AppTextField";
import { ScreenState } from "@/components/ui/ScreenState";
import { useAuth } from "@/features/auth/context/AuthContext";
import { learningApi } from "@/features/learning/api/learning-api";
import { ApiError } from "@/lib/api-client";
import { colors } from "@/theme/colors";
import type {
  AttendanceRecord,
  AttendanceSession,
  AttendanceSessionDetail,
  AttendanceStatus,
  ParentEngagementOverview,
  PortalNotification,
  TeacherAssignedClass,
} from "@/types/learning";

import { DatePickerField } from "@/components/ui/DatePickerField";
import { FilterButton, FilterSheet } from "@/components/ui/FilterSheet";
import { calendarDay, calendarZone } from "@/features/learning/calendar-view";
import { useStudentNotifications } from "@/features/engagement/context/StudentNotifications";
import {
  studentActivityItems,
  type ActivityFilter,
} from "../student-activity-view";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import {
  BrandHero,
  StudentPage,
  Chips,
  ErrorNotice,
} from "@/features/student/components/StudentUI";
import { type StudentNavigate } from "@/navigation/student-routes";

const attendanceLabels: Record<AttendanceStatus, string> = {
  NOT_MARKED: "Chưa điểm danh",
  PRESENT: "Có mặt",
  ABSENT: "Vắng",
  LATE: "Đi muộn",
  EXCUSED: "Vắng có phép",
  LEAVE: "Nghỉ phép",
};
const markableStatuses: AttendanceStatus[] = [
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
  "LEAVE",
];

export function ActivityScreen({
  onNavigate,
}: {
  onNavigate?: StudentNavigate;
}) {
  const { user, accessToken } = useAuth();
  if (!user || !accessToken) return null;
  if (user.role === "TEACHER")
    return <TeacherActivity accessToken={accessToken} />;
  if (user.role === "ADMIN") return <AdminAutomaticNotifications />;
  if (user.role === "PARENT")
    return <ParentActivity accessToken={accessToken} />;
  return <StudentActivity accessToken={accessToken} onNavigate={onNavigate} />;
}

function StudentActivity({
  accessToken,
  onNavigate,
}: {
  accessToken: string;
  onNavigate?: StudentNavigate;
}) {
  const state = useAsyncData(
    async () => ({
      attendance: await learningApi.getMyAttendance(accessToken),
    }),
    [accessToken],
  );
  const feed = useStudentNotifications();
  const action = useAsyncAction();
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [showFilters, setShowFilters] = useState(false);
  const [subject, setSubject] = useState("all");
  const [date, setDate] = useState("");
  const activities = studentActivityItems(
    feed.data,
    state.data?.attendance ?? [],
    {
      status: filter,
      subject,
      date,
    },
  );
  const activeDays = useMemo(
    () =>
      new Set([
        ...feed.data.map((item) =>
          calendarDay(new Date(item.createdAt), calendarZone),
        ),
        ...(state.data?.attendance ?? []).map((item) =>
          item.sessionDate.slice(0, 10),
        ),
      ]),
    [feed.data, state.data?.attendance],
  );
  const subjects = Array.from(
    new Map(
      state.data?.attendance
        .filter((item) => item.subject)
        .map((item) => [item.subject!.id, item.subject!]),
    ).values(),
  );
  async function open(item: PortalNotification) {
    await action.run(() => feed.open(item, onNavigate));
  }
  const filtered = filter !== "all" || subject !== "all" || Boolean(date);
  const filterCount =
    Number(!["all", "unread", "read"].includes(filter)) +
    Number(subject !== "all") +
    Number(Boolean(date));
  let lastDay = "";
  return (
    <StudentPage
      title="Hoạt động"
      hideHeader
      refreshing={state.isLoading || feed.isLoading}
      onRefresh={() => {
        void state.reload();
        void feed.reload();
      }}
    >
      <BrandHero
        icon="bell"
        title="Hoạt động"
        subtitle="Thông báo và lịch sử điểm danh"
        stats={[
          { value: feed.unreadCount, label: "chưa đọc" },
          { value: feed.data.length, label: "thông báo" },
        ]}
      />
      <View className="mt-2 flex-row items-center gap-2">
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Lọc nhanh"
          className="flex-1 flex-row rounded-2xl bg-slate-100 p-1"
        >
          {QUICK.map((item) => {
            const on = filter === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="radio"
                accessibilityLabel={item.label}
                accessibilityState={{ checked: on }}
                onPress={() => setFilter(item.id)}
                className={`min-h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-xl px-2 ${on ? "bg-white" : ""}`}
              >
                <Text
                  variant="label"
                  numberOfLines={1}
                  className={`font-bold ${on ? "text-brand-700" : "text-muted"}`}
                >
                  {item.label}
                </Text>
                {item.id === "unread" && feed.unreadCount ? (
                  <View className="min-w-6 items-center rounded-full bg-red-500 px-1.5">
                    <Text variant="caption" className="font-bold text-white">
                      {feed.unreadCount > 99 ? "99+" : feed.unreadCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        <FilterButton
          label="Bộ lọc hoạt động"
          count={filterCount}
          onPress={() => setShowFilters(true)}
        />
      </View>
      <FilterSheet
        visible={showFilters}
        onClose={() => setShowFilters(false)}
        onReset={() => {
          setFilter("all");
          setSubject("all");
          setDate("");
        }}
        resultLabel={`Xem ${activities.length} mục`}
      >
        <Chips<ActivityFilter>
          label="Trạng thái hoạt động"
          wrap
          value={filter}
          onChange={setFilter}
          items={[
            { id: "all", label: "Tất cả" },
            { id: "unread", label: "Thông báo chưa đọc" },
            { id: "read", label: "Thông báo đã đọc" },
            ...Object.entries(attendanceLabels).map(([id, label]) => ({
              id: id as AttendanceStatus,
              label,
            })),
          ]}
        />
        <Chips
          label="Môn học"
          wrap
          value={subject}
          onChange={setSubject}
          items={[
            { id: "all", label: "Tất cả môn" },
            ...subjects.map((item) => ({ id: item.id, label: item.name })),
          ]}
        />
        <DatePickerField
          label="Ngày"
          value={date}
          onChange={setDate}
          today={calendarDay(new Date(), calendarZone)}
          markedDays={activeDays}
          placeholder="Tất cả ngày"
        />
      </FilterSheet>
      <ErrorNotice message={action.error} />
      {feed.error ? (
        <ScreenState
          title="Không thể tải thông báo"
          message={feed.error}
          onRetry={() => void feed.reload()}
        />
      ) : null}
      {state.error ? (
        <ScreenState
          title="Không thể tải điểm danh"
          message={state.error}
          onRetry={() => void state.reload()}
        />
      ) : null}
      <View>
        {activities.map((entry) => {
          const day = dayLabel(entry.time);
          const header = day !== lastDay ? day : null;
          lastDay = day;
          return (
            <View key={`${entry.type}:${entry.item.id}`}>
              {header ? (
                <Text
                  variant="label"
                  className="mb-2 mt-3 font-bold uppercase tracking-wide text-subtle"
                >
                  {header}
                </Text>
              ) : null}
              {entry.type === "notification" ? (
                <NotificationCard
                  item={entry.item}
                  onRead={() => {
                    if (!action.busy) void open(entry.item);
                  }}
                />
              ) : (
                <AttendanceCard item={entry.item} />
              )}
            </View>
          );
        })}
      </View>
      {state.isLoading || feed.isLoading ? (
        <ScreenState loading />
      ) : !activities.length && !state.error && !feed.error ? (
        <View className="items-center rounded-3xl border border-line bg-white px-6 py-8">
          <View className="size-16 items-center justify-center rounded-3xl bg-brand-50">
            <Icon
              name={filtered ? "search" : "bell"}
              size={30}
              color={colors.brand[600]}
            />
          </View>
          <Text variant="heading" className="mt-4 text-center text-ink">
            {filtered ? "Không có hoạt động phù hợp" : "Chưa có hoạt động"}
          </Text>
          <Text
            variant="label"
            className="mt-1.5 text-center font-normal text-muted"
          >
            {filtered
              ? "Thử đổi bộ lọc để xem thêm."
              : "Thông báo mới và điểm danh sẽ hiện ở đây."}
          </Text>
        </View>
      ) : null}
    </StudentPage>
  );
}

const QUICK: Array<{ id: ActivityFilter; label: string }> = [
  { id: "all", label: "Tất cả" },
  { id: "unread", label: "Chưa đọc" },
  { id: "read", label: "Đã đọc" },
];

function dayLabel(time: number) {
  if (!time) return "Trước đó";
  const key = (value: Date) => value.toLocaleDateString("vi-VN");
  const day = new Date(time);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (key(day) === key(today)) return "Hôm nay";
  if (key(day) === key(yesterday)) return "Hôm qua";
  return day.toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Show ISO timestamps embedded in server messages as local Vietnamese time. */
function readableMessage(message: string) {
  return message.replace(
    /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})/g,
    (iso) => {
      const at = new Date(iso);
      return Number.isNaN(at.getTime())
        ? iso
        : at.toLocaleString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          });
    },
  );
}

function notificationKind(title: string): { icon: IconName; tone: string } {
  if (title.startsWith("Nhắc ôn tập"))
    return { icon: "repeat", tone: "bg-orange-500" };
  if (title.startsWith("Bài kiểm tra"))
    return { icon: "clipboard", tone: "bg-violet-500" };
  if (title.startsWith("Đã công bố"))
    return { icon: "award", tone: "bg-emerald-500" };
  if (title.startsWith("Bài tập"))
    return { icon: "file-text", tone: "bg-brand-500" };
  return { icon: "bell", tone: "bg-brand-500" };
}

function TeacherActivity({ accessToken }: { accessToken: string }) {
  const [classes, setClasses] = useState<TeacherAssignedClass[]>([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [session, setSession] = useState<AttendanceSessionDetail | null>(null);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(
    {},
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"attendance" | "message">("attendance");
  const [audience, setAudience] = useState<"STUDENTS" | "PARENTS">("STUDENTS");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const selectedClass = classes.find((item) => item.id === classId);
  useEffect(() => {
    void learningApi
      .getTeacherClasses(accessToken)
      .then((items) => {
        setClasses(items);
        setClassId(items[0]?.id ?? "");
        setSubjectId(items[0]?.subjects[0]?.id ?? "");
      })
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : "Không thể tải lớp"),
      )
      .finally(() => setLoading(false));
  }, [accessToken]);
  useEffect(() => {
    if (!classId || !subjectId || mode !== "attendance") return;
    setLoading(true);
    setSession(null);
    void learningApi
      .getAttendanceSessions(accessToken, classId, subjectId, date)
      .then((items) => {
        setSessions(items);
        setError("");
      })
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : "Không thể tải điểm danh",
        ),
      )
      .finally(() => setLoading(false));
  }, [accessToken, classId, date, mode, subjectId]);
  async function loadSession(id: string) {
    const detail = await learningApi.getAttendanceSession(accessToken, id);
    setSession(detail);
    setStale(false);
    setStatuses(
      Object.fromEntries(
        detail.students.map((student) => [student.id, student.status]),
      ),
    );
    setNotes(
      Object.fromEntries(
        detail.students.map((student) => [
          student.id,
          student.attendance?.note ?? "",
        ]),
      ),
    );
  }
  async function createSession() {
    setSaving(true);
    try {
      const created = await learningApi.createAttendanceSession(
        accessToken,
        classId,
        subjectId,
        date,
      );
      setSessions((items) => [...items, created]);
      await loadSession(created.id);
    } catch (cause) {
      toast.error(
        "Không thể tạo buổi",
        cause instanceof Error ? cause.message : "Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
    }
  }
  const version = session
    ? {
        expectedUpdatedAt: session.session.updatedAt,
        expectedReopenedCount: session.session.reopenedCount,
      }
    : null;
  const changedMarks = () =>
    session?.students
      .filter(
        (student) =>
          statuses[student.id] !== student.status ||
          (notes[student.id] ?? "") !== (student.attendance?.note ?? ""),
      )
      .map((student) => ({
        studentId: student.id,
        status: statuses[student.id],
        note: notes[student.id] ?? "",
      })) ?? [];
  function mutationError(cause: unknown) {
    if (cause instanceof ApiError && [409, 403].includes(cause.status)) {
      setStale(true);
      Alert.alert(
        "Cần kiểm tra dữ liệu mới",
        cause.message +
          "\nCác lựa chọn trên màn hình vẫn được giữ. Tải lại sẽ bỏ các chỉnh sửa này.",
        [
          { text: "Giữ để đối chiếu", style: "cancel" },
          {
            text: "Tải lại",
            onPress: () => {
              if (session)
                void loadSession(session.session.id).catch((error: unknown) =>
                  setError(
                    error instanceof Error
                      ? error.message
                      : "Không thể tải lại",
                  ),
                );
            },
          },
        ],
      );
    } else
      toast.error(
        "Không thể cập nhật",
        cause instanceof Error ? cause.message : "Vui lòng thử lại.",
      );
  }
  async function saveAttendance() {
    if (!session || !version || saving || stale) return;
    setSaving(true);
    try {
      const records = changedMarks();
      if (!records.length) {
        toast.info("Không có thay đổi");
        return;
      }
      await learningApi.saveAttendanceMarks(
        accessToken,
        session.session.id,
        records,
        version,
        session.session.reopenedCount ? reason : undefined,
      );
      await loadSession(session.session.id);
      toast.success("Đã lưu", "Các thay đổi đã được ghi nhận.");
    } catch (cause) {
      mutationError(cause);
    } finally {
      setSaving(false);
    }
  }
  async function finalizeSession() {
    if (!session || !version || saving || stale) return;
    setSaving(true);
    try {
      const records = changedMarks();
      const saved = records.length
        ? await learningApi.saveAttendanceMarks(
            accessToken,
            session.session.id,
            records,
            version,
            reason,
          )
        : null;
      await learningApi.finalizeAttendanceSession(
        accessToken,
        session.session.id,
        saved
          ? {
              expectedUpdatedAt: saved.updatedAt,
              expectedReopenedCount: saved.reopenedCount,
            }
          : version,
      );
      await loadSession(session.session.id);
      toast.success("Đã chốt", "Học sinh và phụ huynh có thể xem kết quả.");
    } catch (cause) {
      mutationError(cause);
    } finally {
      setSaving(false);
    }
  }
  async function reopenSession() {
    if (!session || !version || saving || stale) return;
    setSaving(true);
    try {
      await learningApi.reopenAttendanceSession(
        accessToken,
        session.session.id,
        reason,
        version,
      );
      await loadSession(session.session.id);
      toast.info("Đã mở lại", "Khi sửa điểm danh, hãy giữ lý do điều chỉnh.");
    } catch (cause) {
      mutationError(cause);
    } finally {
      setSaving(false);
    }
  }
  function confirmSend() {
    if (!title.trim() || !message.trim()) {
      setError("Vui lòng nhập tiêu đề và nội dung.");
      return;
    }
    Alert.alert(
      "Xác nhận gửi",
      `Gửi đến ${audience === "STUDENTS" ? "học sinh" : "phụ huynh"} của lớp?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Gửi",
          onPress: () => {
            setSaving(true);
            void learningApi
              .sendClassNotification(accessToken, {
                classId,
                subjectId,
                audience,
                title: title.trim(),
                message: message.trim(),
              })
              .then((result) => {
                toast.success("Đã gửi", `${result.recipientCount} người nhận.`);
                setTitle("");
                setMessage("");
              })
              .catch((cause: unknown) =>
                setError(
                  cause instanceof Error ? cause.message : "Không thể gửi",
                ),
              )
              .finally(() => setSaving(false));
          },
        },
      ],
    );
  }
  if (loading && !classes.length)
    return (
      <Screen>
        <ScreenState loading />
      </Screen>
    );
  return (
    <Screen scrollable className="pb-32 pt-4">
      <AppHeader eyebrow="Giáo viên" title="Điểm danh lớp" />
      <View className="mt-6 flex-row rounded-3xl bg-white p-1 shadow-sm">
        <ModeButton
          label="Điểm danh"
          active={mode === "attendance"}
          onPress={() => setMode("attendance")}
        />
        <ModeButton
          label="Thông báo"
          active={mode === "message"}
          onPress={() => setMode("message")}
        />
      </View>
      <Section title="Chọn lớp và môn">
        <View className="flex-row flex-wrap gap-2">
          {classes.map((item) => (
            <Chip
              key={item.id}
              label={item.code}
              active={item.id === classId}
              onPress={() => {
                setClassId(item.id);
                setSubjectId(item.subjects[0]?.id ?? "");
              }}
            />
          ))}
        </View>
        <View className="mt-3 flex-row flex-wrap gap-2">
          {selectedClass?.subjects.map((item) => (
            <Chip
              key={item.id}
              label={item.vietnameseName || item.name}
              active={item.id === subjectId}
              onPress={() => setSubjectId(item.id)}
            />
          ))}
        </View>
      </Section>
      {error ? (
        <Text
          accessibilityRole="alert"
          variant="label"
          className="mt-4 rounded-2xl bg-red-50 p-4 font-semibold text-red-700"
        >
          {error}
        </Text>
      ) : null}
      {mode === "attendance" ? (
        <Section title={`Buổi điểm danh · ${date}`}>
          {loading ? (
            <ScreenState loading />
          ) : (
            <>
              <View className="flex-row flex-wrap gap-2">
                {sessions.map((item) => (
                  <Chip
                    key={item.id}
                    label={`${item.startTime || item.period || item.label || "Buổi mặc định"} · ${item.status}`}
                    active={item.id === session?.session.id}
                    onPress={() => {
                      void loadSession(item.id).catch((cause: unknown) =>
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : "Không thể tải buổi",
                        ),
                      );
                    }}
                  />
                ))}
              </View>
              {!sessions.some((item) => item.slotKey === "DEFAULT") ? (
                <AppButton
                  className="mt-4"
                  label="Tạo buổi mặc định"
                  loading={saving}
                  onPress={() => void createSession()}
                />
              ) : null}
              {session ? (
                <>
                  <Text
                    variant="label"
                    className="mt-4 font-semibold text-muted"
                  >
                    Trạng thái: {session.session.status} · Chưa điểm danh:{" "}
                    {session.summary.NOT_MARKED}
                  </Text>
                  <View className="mt-3 gap-3">
                    {session.students.map((student) => (
                      <AppCard key={student.id} className="p-4">
                        <Text variant="label" className="font-bold text-ink">
                          {student.fullName}
                        </Text>
                        <Text variant="caption" className="mt-1 text-muted">
                          {student.accountName} ·{" "}
                          {
                            attendanceLabels[
                              statuses[student.id] ?? "NOT_MARKED"
                            ]
                          }
                        </Text>
                        {session.session.status === "OPEN" ? (
                          <>
                            <View className="mt-3 flex-row flex-wrap gap-2">
                              {markableStatuses.map((status) => (
                                <Chip
                                  key={status}
                                  label={attendanceLabels[status]}
                                  active={statuses[student.id] === status}
                                  onPress={() => {
                                    if (!saving && !stale)
                                      setStatuses((current) => ({
                                        ...current,
                                        [student.id]: status,
                                      }));
                                  }}
                                />
                              ))}
                            </View>
                            <AppTextField
                              label="Ghi chú"
                              value={notes[student.id] ?? ""}
                              onChangeText={(value) => {
                                if (!saving && !stale)
                                  setNotes((current) => ({
                                    ...current,
                                    [student.id]: value,
                                  }));
                              }}
                              placeholder="Ghi chú nếu cần"
                            />
                          </>
                        ) : null}
                      </AppCard>
                    ))}
                  </View>
                  {session.session.reopenedCount ||
                  session.session.status === "FINALIZED" ? (
                    <AppTextField
                      label="Lý do mở lại/điều chỉnh"
                      value={reason}
                      onChangeText={setReason}
                      placeholder="Nhập lý do tối thiểu 3 ký tự"
                    />
                  ) : null}
                  {session.session.status === "OPEN" ? (
                    <>
                      <AppButton
                        className="mt-5"
                        label="Lưu thay đổi"
                        loading={saving}
                        disabled={stale}
                        onPress={() => void saveAttendance()}
                      />
                      <AppButton
                        className="mt-3"
                        label="Chốt buổi"
                        loading={saving}
                        disabled={stale}
                        onPress={() => void finalizeSession()}
                      />
                    </>
                  ) : session.session.status === "FINALIZED" ? (
                    <AppButton
                      className="mt-5"
                      label="Mở lại để sửa"
                      loading={saving}
                      disabled={stale}
                      onPress={() => void reopenSession()}
                    />
                  ) : null}
                </>
              ) : (
                <Empty text="Chọn hoặc tạo một buổi để điểm danh." />
              )}
            </>
          )}
        </Section>
      ) : (
        <Section title="Soạn thông báo">
          <View className="flex-row gap-2">
            <Chip
              label="Học sinh"
              active={audience === "STUDENTS"}
              onPress={() => setAudience("STUDENTS")}
            />
            <Chip
              label="Phụ huynh"
              active={audience === "PARENTS"}
              onPress={() => setAudience("PARENTS")}
            />
          </View>
          <View className="mt-4 gap-4">
            <AppTextField
              label="Tiêu đề"
              value={title}
              onChangeText={setTitle}
              placeholder="Nhắc lịch kiểm tra"
            />
            <MessageInput value={message} onChange={setMessage} />
            <AppButton
              label="Gửi thông báo"
              loading={saving}
              onPress={confirmSend}
            />
          </View>
        </Section>
      )}
    </Screen>
  );
}

function ParentActivity({ accessToken }: { accessToken: string }) {
  const [data, setData] = useState<ParentEngagementOverview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void learningApi
      .getParentEngagementOverview(accessToken)
      .then(setData)
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : "Không thể tải dữ liệu",
        ),
      );
  }, [accessToken]);
  if (!data && !error)
    return (
      <Screen>
        <ScreenState loading />
      </Screen>
    );
  return (
    <Screen scrollable className="pb-32 pt-4">
      <AppHeader eyebrow="Phụ huynh" title="Đồng hành cùng con" />
      {error ? (
        <ScreenState
          icon="wifi-off"
          title="Chưa tải được dữ liệu"
          message={error}
        />
      ) : data ? (
        <View className="mt-8 gap-8">
          <Section title="Thông báo">
            {data.notifications.length ? (
              data.notifications.map((item) => (
                <NotificationCard key={item.id} item={item} />
              ))
            ) : (
              <Empty text="Chưa có thông báo." />
            )}
          </Section>
          <Section title="Điểm danh">
            {data.attendance.length ? (
              data.attendance.map((item) => (
                <AttendanceCard key={item.id} item={item} />
              ))
            ) : (
              <Empty text="Chưa có dữ liệu điểm danh." />
            )}
          </Section>
          <Section title="Bài thi sắp tới">
            {data.upcomingExams.length ? (
              data.upcomingExams.map((exam) => (
                <AppCard key={exam.id} className="mb-3 p-5">
                  <View className="h-1 w-8 rounded-full bg-orange-400" />
                  <Text
                    variant="caption"
                    className="mt-3 font-semibold text-muted"
                  >
                    {exam.subjectName} · {exam.className}
                  </Text>
                  <Text variant="body" className="mt-1 font-extrabold text-ink">
                    {exam.title}
                  </Text>
                  <Text variant="label" className="font-normal mt-3 text-muted">
                    {new Date(exam.startsAt).toLocaleString("vi-VN")}
                  </Text>
                </AppCard>
              ))
            ) : (
              <Empty text="Chưa có bài thi sắp tới." />
            )}
          </Section>
        </View>
      ) : null}
    </Screen>
  );
}

function AdminAutomaticNotifications() {
  return (
    <Screen scrollable className="pb-32 pt-4">
      <AppHeader eyebrow="Quản trị" title="Thông báo tính năng" />
      <AppCard className="mt-8 p-6">
        <View className="size-12 items-center justify-center rounded-2xl bg-emerald-50">
          <Icon name="bell" size={22} color="#047857" />
        </View>
        <Text variant="heading" className="mt-5 font-extrabold text-ink">
          Đang gửi tự động
        </Text>
        <Text variant="label" className="font-normal mt-3 text-muted">
          Khi Admin thay đổi quyền tính năng, hệ thống tự so sánh cấu hình trước
          và sau rồi thông báo đến đúng tài khoản bị ảnh hưởng. Bạn không cần
          soạn broadcast thủ công.
        </Text>
        <View className="mt-5 flex-row items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3">
          <Icon name="check-circle" size={18} color="#047857" />
          <Text variant="label" className="flex-1 font-bold text-emerald-700">
            Áp dụng ngay sau khi lưu quyền thành công
          </Text>
        </View>
      </AppCard>
      <Section title="Nguyên tắc gửi">
        <AppCard className="p-5">
          <Text variant="label" className="font-bold text-ink">
            Đúng người nhận
          </Text>
          <Text variant="label" className="font-normal mt-2 text-muted">
            Tài khoản không thay đổi quyền sẽ không nhận thông báo thừa.
          </Text>
        </AppCard>
        <AppCard className="mt-3 p-5">
          <Text variant="label" className="font-bold text-ink">
            Không làm mất thay đổi
          </Text>
          <Text variant="label" className="font-normal mt-2 text-muted">
            Nếu kênh thông báo gặp lỗi, cấu hình quyền đã lưu vẫn được giữ và sự
            cố được ghi nhận phía máy chủ.
          </Text>
        </AppCard>
      </Section>
    </Screen>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mt-6">
      <Text variant="heading" className="mb-3 font-extrabold text-ink">
        {title}
      </Text>
      {children}
    </View>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <AppCard className="p-4">
      <Text variant="body" className="text-center text-muted">
        {text}
      </Text>
    </AppCard>
  );
}
function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`min-h-11 justify-center rounded-full px-4 ${active ? "bg-brand-600" : "bg-white"}`}
    >
      <Text
        variant="label"
        className={`font-bold ${active ? "text-white" : "text-muted"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
function ModeButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`h-11 flex-1 items-center justify-center rounded-[20px] ${active ? "bg-brand-600" : "bg-transparent"}`}
    >
      <Text
        variant="label"
        className={`font-bold ${active ? "text-white" : "text-muted"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
function MessageInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View className="gap-2">
      <Text variant="label" className="font-semibold text-ink">
        Nội dung
      </Text>
      <TextInput
        multiline
        textAlignVertical="top"
        value={value}
        onChangeText={onChange}
        placeholder="Nhập nội dung rõ ràng..."
        placeholderTextColor={colors.subtle}
        variant="body"
        className="min-h-36 rounded-[28px] bg-white p-4 text-ink shadow-sm"
      />
    </View>
  );
}
function AttendanceCard({ item }: { item: AttendanceRecord }) {
  const present = item.status === "PRESENT";
  const absent = item.status === "ABSENT";
  return (
    <AppCard className="mb-3 flex-row items-center gap-4 p-4">
      <View
        className={`size-12 items-center justify-center rounded-2xl ${present ? "bg-emerald-500" : absent ? "bg-red-500" : "bg-amber-500"}`}
      >
        <Icon
          name={present ? "check" : absent ? "x" : "clock"}
          size={24}
          color="#ffffff"
        />
      </View>
      <View className="min-w-0 flex-1">
        <Text
          variant="body"
          className="font-extrabold text-ink"
          numberOfLines={1}
        >
          {item.studentName || item.subject?.name || "Điểm danh"}
        </Text>
        <View className="mt-1.5 flex-row flex-wrap items-center gap-2">
          <View
            className={`rounded-lg px-2.5 py-1 ${present ? "bg-emerald-50" : absent ? "bg-red-50" : "bg-amber-50"}`}
          >
            <Text
              variant="caption"
              className={`font-bold ${present ? "text-emerald-700" : absent ? "text-red-700" : "text-amber-700"}`}
            >
              {attendanceLabels[item.status]}
            </Text>
          </View>
          <Text variant="label" className="font-normal text-muted">
            Điểm danh ·{" "}
            {new Date(item.sessionDate).toLocaleDateString("vi-VN", {
              timeZone: "UTC",
            })}
            {item.startTime ? ` · ${item.startTime}` : ""}
          </Text>
        </View>
        {item.note ? (
          <Text variant="label" className="mt-1.5 font-normal text-muted">
            {item.note}
          </Text>
        ) : null}
      </View>
    </AppCard>
  );
}
function NotificationCard({
  item,
  onRead,
}: {
  item: PortalNotification;
  onRead?: () => void;
}) {
  const unread = !item.readAt;
  const kind = notificationKind(item.title);
  const at = new Date(item.createdAt);
  return (
    <Pressable
      onPress={onRead}
      disabled={!onRead}
      accessibilityRole="button"
      accessibilityLabel={`${unread ? "Chưa đọc: " : ""}${item.title}`}
    >
      <AppCard
        className={`mb-3 flex-row gap-4 p-4 ${unread ? "" : "bg-slate-50"}`}
      >
        <View
          className={`size-12 items-center justify-center rounded-2xl ${unread ? kind.tone : "bg-slate-200"}`}
        >
          <Icon
            name={kind.icon}
            size={22}
            color={unread ? "#ffffff" : colors.muted}
          />
        </View>
        <View className="min-w-0 flex-1">
          <View className="flex-row items-start gap-2">
            <Text
              variant="body"
              numberOfLines={2}
              className={`flex-1 ${unread ? "font-extrabold text-ink" : "font-semibold text-muted"}`}
            >
              {item.title}
            </Text>
            {unread ? (
              <View className="mt-2 size-2.5 rounded-full bg-red-500" />
            ) : null}
          </View>
          {item.message ? (
            <Text
              variant="label"
              numberOfLines={3}
              className="mt-1 font-normal text-muted"
            >
              {readableMessage(item.message)}
            </Text>
          ) : null}
          <Text variant="caption" className="mt-2 font-semibold text-subtle">
            {[
              item.senderName,
              Number.isNaN(at.getTime())
                ? null
                : at.toLocaleTimeString("vi-VN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
      </AppCard>
    </Pressable>
  );
}
