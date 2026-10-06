import { Alert } from "@/lib/alert";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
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
import { colors } from "@/theme/colors";
import type {
  AttendanceRecord,
  AttendanceRoster,
  AttendanceStatus,
  ParentEngagementOverview,
  PortalNotification,
  TeacherAssignedClass,
} from "@/types/learning";

import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import {
  StudentPage,
  Chips,
  DataState,
  ErrorNotice,
} from "@/features/student/components/StudentUI";
import {
  studentRouteFromUrl,
  type StudentNavigate,
} from "@/navigation/student-routes";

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
  const state = useAsyncData(async () => {
    const [attendance, notifications] = await Promise.all([
      learningApi.getMyAttendance(accessToken),
      learningApi.getNotifications(accessToken),
    ]);
    return { attendance, notifications };
  }, [accessToken]);
  const action = useAsyncAction();
  const [tab, setTab] = useState("notifications");
  const [filter, setFilter] = useState("all");
  const [subject, setSubject] = useState("all");
  const [date, setDate] = useState("");
  const notifications =
    state.data?.notifications.filter(
      (item) =>
        filter === "all" ||
        (filter === "unread" ? !item.readAt : Boolean(item.readAt)),
    ) ?? [];
  const attendance =
    state.data?.attendance.filter(
      (item) =>
        (subject === "all" || item.subject?.id === subject) &&
        (!date || item.sessionDate.slice(0, 10) === date) &&
        (filter === "all" || item.status === filter),
    ) ?? [];
  const subjects = Array.from(
    new Map(
      state.data?.attendance
        .filter((item) => item.subject)
        .map((item) => [item.subject!.id, item.subject!]),
    ).values(),
  );
  async function open(item: PortalNotification) {
    await action.run(async () => {
      if (!item.readAt) {
        await learningApi.markNotificationRead(accessToken, item.id);
        await state.refresh();
      }
      const route =
        studentRouteFromUrl(item.actionUrl) ??
        (item.examId ? { screen: "exam" as const, examId: item.examId } : null);
      if (route) onNavigate?.(route);
    });
  }
  return (
    <StudentPage
      title="Hoạt động"
      subtitle="Thông báo và lịch sử điểm danh của bạn."
      refreshing={state.isLoading}
      onRefresh={() => void state.reload()}
    >
      <Chips
        label="Nội dung"
        value={tab}
        onChange={(value) => {
          setTab(value);
          setFilter("all");
        }}
        items={[
          {
            id: "notifications",
            label: `Thông báo (${state.data?.notifications.filter((item) => !item.readAt).length ?? 0} mới)`,
          },
          { id: "attendance", label: "Điểm danh" },
        ]}
      />
      <ErrorNotice message={action.error} />
      <DataState state={state}>
        {tab === "notifications" ? (
          <>
            <Chips
              label="Trạng thái"
              value={filter}
              onChange={setFilter}
              items={[
                { id: "all", label: "Tất cả" },
                { id: "unread", label: "Chưa đọc" },
                { id: "read", label: "Đã đọc" },
              ]}
            />
            {notifications.length ? (
              notifications.map((item) => (
                <NotificationCard
                  key={item.id}
                  item={item}
                  onRead={() => {
                    if (!action.busy) void open(item);
                  }}
                />
              ))
            ) : (
              <Empty text="Không có thông báo phù hợp." />
            )}
          </>
        ) : (
          <>
            <Chips
              label="Điểm danh"
              value={filter}
              onChange={setFilter}
              items={[
                { id: "all", label: "Tất cả" },
                { id: "PRESENT", label: "Có mặt" },
                { id: "ABSENT", label: "Vắng" },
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
            {attendance.length ? (
              attendance.map((item) => (
                <AttendanceCard key={item.id} item={item} />
              ))
            ) : (
              <Empty text="Không có dữ liệu điểm danh phù hợp." />
            )}
          </>
        )}
      </DataState>
    </StudentPage>
  );
}

function TeacherActivity({ accessToken }: { accessToken: string }) {
  const [classes, setClasses] = useState<TeacherAssignedClass[]>([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [roster, setRoster] = useState<AttendanceRoster | null>(null);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"attendance" | "message">("attendance");
  const [audience, setAudience] = useState<"STUDENTS" | "PARENTS">("STUDENTS");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const date = new Date().toISOString().slice(0, 10);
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
    void learningApi
      .getClassAttendance(accessToken, classId, subjectId, date)
      .then((result) => {
        setRoster(result);
        setStatuses(
          Object.fromEntries(
            result.students.map((student) => [
              student.id,
              student.attendance?.status ?? "PRESENT",
            ]),
          ),
        );
      })
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : "Không thể tải điểm danh",
        ),
      )
      .finally(() => setLoading(false));
  }, [accessToken, classId, date, mode, subjectId]);
  const summary = useMemo(
    () => Object.values(statuses).filter((value) => value === "PRESENT").length,
    [statuses],
  );
  async function saveAttendance() {
    if (!roster) return;
    setSaving(true);
    try {
      await learningApi.saveClassAttendance(
        accessToken,
        classId,
        subjectId,
        date,
        roster.students.map((student) => ({
          studentId: student.id,
          status: statuses[student.id] ?? "PRESENT",
        })),
      );
      Alert.alert("Đã lưu", "Điểm danh đã được đồng bộ.");
    } catch (cause) {
      Alert.alert(
        "Không thể lưu",
        cause instanceof Error ? cause.message : "Vui lòng thử lại.",
      );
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
                Alert.alert("Đã gửi", `${result.recipientCount} người nhận.`);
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
      <AppHeader eyebrow="Giáo viên" title="Lớp học hôm nay" />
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
          className="mt-4 rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700"
        >
          {error}
        </Text>
      ) : null}
      {mode === "attendance" ? (
        <Section
          title={`Điểm danh · ${summary}/${roster?.students.length ?? 0} có mặt`}
        >
          {loading ? (
            <ScreenState loading />
          ) : roster?.students.length ? (
            <>
              <View className="gap-3">
                {roster.students.map((student) => {
                  const present = statuses[student.id] !== "ABSENT";
                  return (
                    <Pressable
                      key={student.id}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: present }}
                      onPress={() =>
                        setStatuses((current) => ({
                          ...current,
                          [student.id]: present ? "ABSENT" : "PRESENT",
                        }))
                      }
                      className={`min-h-20 flex-row items-center rounded-3xl p-4 ${present ? "bg-emerald-50" : "bg-red-50"}`}
                    >
                      <View
                        className={`size-11 items-center justify-center rounded-full ${present ? "bg-emerald-100" : "bg-red-100"}`}
                      >
                        <Feather
                          name={present ? "check" : "x"}
                          size={20}
                          color={present ? "#047857" : "#be123c"}
                        />
                      </View>
                      <View className="ml-3 flex-1">
                        <Text className="font-bold text-ink">
                          {student.fullName}
                        </Text>
                        <Text className="mt-1 text-xs text-muted">
                          {student.accountName} · {present ? "Có mặt" : "Vắng"}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <AppButton
                className="mt-5"
                label="Lưu điểm danh"
                loading={saving}
                onPress={() => void saveAttendance()}
              />
            </>
          ) : (
            <Empty text="Lớp chưa có học sinh." />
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
                  <Text className="mt-3 text-xs font-semibold text-muted">
                    {exam.subjectName} · {exam.className}
                  </Text>
                  <Text className="mt-1 text-base font-extrabold text-ink">
                    {exam.title}
                  </Text>
                  <Text className="mt-3 text-sm text-muted">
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
          <Feather name="bell" size={22} color="#047857" />
        </View>
        <Text className="mt-5 text-xl font-extrabold text-ink">
          Đang gửi tự động
        </Text>
        <Text className="mt-3 text-sm leading-6 text-muted">
          Khi Admin thay đổi quyền tính năng, hệ thống tự so sánh cấu hình trước
          và sau rồi thông báo đến đúng tài khoản bị ảnh hưởng. Bạn không cần
          soạn broadcast thủ công.
        </Text>
        <View className="mt-5 flex-row items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3">
          <Feather name="check-circle" size={18} color="#047857" />
          <Text className="flex-1 text-sm font-bold text-emerald-700">
            Áp dụng ngay sau khi lưu quyền thành công
          </Text>
        </View>
      </AppCard>
      <Section title="Nguyên tắc gửi">
        <AppCard className="p-5">
          <Text className="text-sm font-bold text-ink">Đúng người nhận</Text>
          <Text className="mt-2 text-sm leading-6 text-muted">
            Tài khoản không thay đổi quyền sẽ không nhận thông báo thừa.
          </Text>
        </AppCard>
        <AppCard className="mt-3 p-5">
          <Text className="text-sm font-bold text-ink">
            Không làm mất thay đổi
          </Text>
          <Text className="mt-2 text-sm leading-6 text-muted">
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
      <Text className="mb-3 text-xl font-extrabold text-ink">{title}</Text>
      {children}
    </View>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <AppCard className="p-4">
      <Text className="text-center text-base leading-6 text-muted">{text}</Text>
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
        className={`text-sm font-bold ${active ? "text-white" : "text-muted"}`}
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
        className={`text-sm font-bold ${active ? "text-white" : "text-muted"}`}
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
      <Text className="text-sm font-semibold text-ink">Nội dung</Text>
      <TextInput
        multiline
        textAlignVertical="top"
        value={value}
        onChangeText={onChange}
        placeholder="Nhập nội dung rõ ràng..."
        placeholderTextColor={colors.subtle}
        className="min-h-36 rounded-[28px] bg-white p-4 text-base leading-6 text-ink shadow-sm"
      />
    </View>
  );
}
function AttendanceCard({ item }: { item: AttendanceRecord }) {
  const present = item.status === "PRESENT";
  return (
    <AppCard className="mb-3 flex-row items-center p-4">
      <View
        className={`size-11 items-center justify-center rounded-full ${present ? "bg-emerald-50" : "bg-red-50"}`}
      >
        <Feather
          name={present ? "check" : "x"}
          size={20}
          color={present ? "#047857" : "#be123c"}
        />
      </View>
      <View className="ml-3 flex-1">
        <Text className="text-base font-bold text-ink">
          {item.studentName || item.subject?.name || "Điểm danh"}
        </Text>
        <Text className="mt-1 text-sm text-muted">
          {present ? "Có mặt" : "Vắng"} ·{" "}
          {new Date(item.sessionDate).toLocaleDateString("vi-VN")}
        </Text>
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
          <Text className="ml-2 flex-1 text-base font-extrabold text-ink">
            {item.title}
          </Text>
        </View>
        <Text className="mt-2 text-base leading-6 text-muted">
          {item.message}
        </Text>
        <Text className="mt-2 text-sm font-semibold text-brand-700">
          {item.senderName} · {new Date(item.createdAt).toLocaleString("vi-VN")}
        </Text>
      </AppCard>
    </Pressable>
  );
}
