import { Alert } from "@/lib/alert";
import { toast } from "@/lib/toast";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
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

import { useStudentNotifications } from "@/features/engagement/context/StudentNotifications";
import { studentActivityItems, type ActivityFilter } from "../student-activity-view";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import {
  StudentPage,
  Chips,
  ErrorNotice,
} from "@/features/student/components/StudentUI";
import {
  type StudentNavigate,
} from "@/navigation/student-routes";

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
  const activities = studentActivityItems(feed.data, state.data?.attendance ?? [], {
    status: filter, subject, date,
  });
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
  return (
    <StudentPage
      title="Hoạt động"
      subtitle="Thông báo và lịch sử điểm danh của bạn."
      refreshing={state.isLoading || feed.isLoading}
      onRefresh={() => {
        void state.reload();
        void feed.reload();
      }}
    >
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="label" className="flex-1 font-semibold text-muted">
          {feed.unreadCount} thông báo chưa đọc
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Bộ lọc hoạt động" accessibilityState={{ expanded: showFilters }} onPress={() => setShowFilters((value) => !value)} className="min-h-11 flex-row items-center gap-2 rounded-full bg-white px-4">
          <Icon name="sliders" size={16} color={colors.brand[700]} />
          <Text variant="label" className="font-bold text-brand-700">Bộ lọc{filter !== "all" || subject !== "all" || date ? " •" : ""}</Text>
        </Pressable>
      </View>
      {showFilters ? (
        <View className="gap-4">
            <Chips<ActivityFilter>
              label="Trạng thái hoạt động"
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
              value={subject}
              onChange={setSubject}
              items={[
                { id: "all", label: "Tất cả môn" },
                ...subjects.map((item) => ({ id: item.id, label: item.name })),
              ]}
            />
            <AppTextField
              label="Ngày (YYYY-MM-DD), bỏ trống để xem tất cả"
              value={date}
              onChangeText={setDate}
              placeholder="2026-10-03"
              autoCapitalize="none"
            />
            <AppButton label="Xóa bộ lọc" variant="secondary" onPress={() => {
              setFilter("all"); setSubject("all"); setDate("");
            }} />
        </View>
      ) : null}
      <ErrorNotice message={action.error} />
      {feed.error ? <ScreenState title="Không thể tải thông báo" message={feed.error} onRetry={() => void feed.reload()} /> : null}
      {state.error ? <ScreenState title="Không thể tải điểm danh" message={state.error} onRetry={() => void state.reload()} /> : null}
      {activities.map((entry) => entry.type === "notification" ? (
        <NotificationCard key={`notification:${entry.item.id}`} item={entry.item} onRead={() => {
          if (!action.busy) void open(entry.item);
        }} />
      ) : <AttendanceCard key={`attendance:${entry.item.id}`} item={entry.item} />)}
      {state.isLoading || feed.isLoading ? <ScreenState loading /> : !activities.length && !state.error && !feed.error ? <Empty text="Không có hoạt động phù hợp." /> : null}
    </StudentPage>
  );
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
          variant="label" className="mt-4 rounded-2xl bg-red-50 p-4 font-semibold text-red-700"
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
                  <Text variant="label" className="mt-4 font-semibold text-muted">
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
                  <Text variant="caption" className="mt-3 font-semibold text-muted">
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
          <Text variant="label" className="font-bold text-ink">Đúng người nhận</Text>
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
      <Text variant="heading" className="mb-3 font-extrabold text-ink">{title}</Text>
      {children}
    </View>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <AppCard className="p-4">
      <Text variant="body" className="text-center text-muted">{text}</Text>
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
        variant="label" className={`font-bold ${active ? "text-white" : "text-muted"}`}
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
        variant="label" className={`font-bold ${active ? "text-white" : "text-muted"}`}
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
      <Text variant="label" className="font-semibold text-ink">Nội dung</Text>
      <TextInput
        multiline
        textAlignVertical="top"
        value={value}
        onChangeText={onChange}
        placeholder="Nhập nội dung rõ ràng..."
        placeholderTextColor={colors.subtle}
        variant="body" className="min-h-36 rounded-[28px] bg-white p-4 text-ink shadow-sm"
      />
    </View>
  );
}
function AttendanceCard({ item }: { item: AttendanceRecord }) {
  const present = item.status === "PRESENT";
  return (
    <AppCard className="mb-3 flex-row items-center p-4">
      <View
        className={`size-11 items-center justify-center rounded-full ${present ? "bg-emerald-50" : item.status === "ABSENT" ? "bg-red-50" : "bg-amber-50"}`}
      >
        <Icon
          name={present ? "check" : item.status === "ABSENT" ? "x" : "clock"}
          size={20}
          color={
            present
              ? "#047857"
              : item.status === "ABSENT"
                ? "#be123c"
                : "#a16207"
          }
        />
      </View>
      <View className="ml-3 flex-1">
        <Text variant="caption" className="mb-1 font-semibold text-muted">Điểm danh</Text>
        <Text variant="body" className="font-bold text-ink">
          {item.studentName || item.subject?.name || "Điểm danh"}
        </Text>
        <Text variant="label" className="font-normal mt-1 text-muted">
          {attendanceLabels[item.status]} ·{" "}
          {new Date(item.sessionDate).toLocaleDateString("vi-VN", {
            timeZone: "UTC",
          })}
          {item.startTime ? ` · ${item.startTime}` : ""}
        </Text>
        {item.note ? (
          <Text variant="caption" className="mt-1 text-muted">{item.note}</Text>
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
  return (
    <Pressable onPress={onRead} disabled={!onRead}>
      <AppCard className={`mb-3 p-4 ${item.readAt ? "opacity-70" : ""}`}>
        <View className="flex-row items-center">
          <View
            className={`size-2 rounded-full ${item.readAt ? "bg-slate-300" : "bg-brand-500"}`}
          />
          <Text variant="body" className="ml-2 flex-1 font-extrabold text-ink">
            {item.title}
          </Text>
        </View>
        <Text variant="body" className="mt-2 text-muted">
          {item.message}
        </Text>
        <Text variant="label" className="mt-2 font-semibold text-brand-700">
          {item.senderName} · {new Date(item.createdAt).toLocaleString("vi-VN")}
        </Text>
      </AppCard>
    </Pressable>
  );
}
