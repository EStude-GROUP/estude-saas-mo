import type { StudentNavigate } from "@/navigation/student-routes";
import { AppButton } from "@/components/ui/AppButton";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { Feather } from "@expo/vector-icons";

import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { AppCard } from "@/components/ui/AppCard";
import { DashedDivider } from "@/components/ui/DashedDivider";
import { ScreenState } from "@/components/ui/ScreenState";
import { useAuth } from "@/features/auth/context/AuthContext";
import { learningApi } from "@/features/learning/api/learning-api";
import { useStudentNotifications } from "@/features/engagement/context/StudentNotifications";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type {
  DashboardMetric,
  Exam,
  PortalNotification,
} from "@/types/learning";

interface HomeScreenProps {
  onStudentNavigate?: StudentNavigate;
  onOpenMenu: () => void;
  onOpenNotifications: () => void;
  onOpenExams: () => void;
  onOpenCalendar: () => void;
  onOpenProfile: () => void;
}

export function HomeScreen({
  onOpenMenu,
  onOpenNotifications,
  onOpenExams,
  onOpenCalendar,
  onOpenProfile,
  onStudentNavigate,
}: HomeScreenProps) {
  const { user, accessToken } = useAuth();
  if (!user || !accessToken) return null;

  if (user.role === "STUDENT")
    return (
      <StudentHome
        onOpenMenu={onOpenMenu}
        onNavigate={onStudentNavigate}
        accessToken={accessToken}
        onOpenNotifications={onOpenNotifications}
        onOpenCalendar={onOpenCalendar}
        onOpenExams={onOpenExams}
        onOpenProfile={onOpenProfile}
      />
    );
  if (user.role === "TEACHER" || user.role === "ADMIN")
    return <StaffHome accessToken={accessToken} onOpenMenu={onOpenMenu} />;
  return <ParentHome onOpenMenu={onOpenMenu} />;
}

function StudentHome({
  onOpenMenu,
  onNavigate,
  accessToken,
  onOpenNotifications,
  onOpenExams,
  onOpenCalendar,
  onOpenProfile,
}: {
  onOpenMenu: () => void;
  onNavigate?: StudentNavigate;
  accessToken: string;
  onOpenNotifications: () => void;
  onOpenExams: () => void;
  onOpenCalendar: () => void;
  onOpenProfile: () => void;
}) {
  const { user } = useAuth();
  const overview = useAsyncData(
    () => learningApi.getStudentOverview(accessToken),
    [accessToken],
  );
  const exams = useAsyncData(
    () => learningApi.getExams(accessToken),
    [accessToken],
  );
  const notifications = useStudentNotifications();
  const notificationAction = useAsyncAction();
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const week = weekDays(new Date());
  const unreadCount =
    notifications.data?.filter((item) => !item.readAt).length ?? 0;
  const upcomingExams = (exams.data ?? [])
    .filter(
      (exam) =>
        exam.published &&
        new Date(exam.settings.endsAt).getTime() > Date.now() &&
        exam.studentStatus !== "SUBMITTED",
    )
    .sort(
      (left, right) =>
        new Date(left.settings.startsAt).getTime() -
        new Date(right.settings.startsAt).getTime(),
    )
    .slice(0, 3);
  const recentNotifications = (notifications.data ?? []).slice(0, 3);

  return (
    <Screen scrollable className="pb-32 pt-4">
      <View className="w-full max-w-3xl self-center">
        <AppHeader
          onMenu={onOpenMenu}
          eyebrow={greeting()}
          title={firstName(user?.fullName)}
          userName={user?.fullName}
          imageUrl={user?.avatarUrl}
          onNotification={onOpenNotifications}
          unreadCount={unreadCount}
          onAvatarPress={onOpenProfile}
        />

        {onNavigate ? (
          <View className="mt-6 gap-3">
            <Text className="text-xl font-bold text-ink">
              Không gian học tập
            </Text>
            <View className="flex-row flex-wrap gap-3">
              {(
                [
                  { screen: "courses", label: "Môn học" },
                  { screen: "assignments", label: "Bài tập" },
                  { screen: "study-coach", label: "AI Study Coach" },
                  { screen: "plans", label: "Lộ trình học" },
                  { screen: "grades", label: "Sổ điểm" },
                  { screen: "review", label: "Ôn tập bài thi" },
                ] as const
              ).map((item) => (
                <Pressable
                  key={item.screen}
                  accessibilityRole="button"
                  onPress={() => onNavigate({ screen: item.screen })}
                  className="min-h-14 min-w-[46%] flex-1 justify-center rounded-2xl bg-white px-4"
                >
                  <Text className="font-bold text-brand-700">
                    {item.label} →
                  </Text>
                </Pressable>
              ))}
            </View>
            {overview.data ? (
              <AppCard className="p-4">
                <Text className="font-bold text-ink">Kết quả gần đây</Text>
                <Text className="mt-2 text-sm text-muted">
                  {overview.data.examResults.length} kết quả bài thi
                </Text>
                {overview.data.examResults.slice(0, 3).map((result) => (
                  <Pressable
                    key={result.id}
                    accessibilityRole="button"
                    className="mt-3 py-2"
                    onPress={() =>
                      onNavigate({ screen: "attempt", attemptId: result.id })
                    }
                  >
                    <Text className="font-semibold text-ink">
                      {result.title}
                    </Text>
                    <Text className="mt-1 text-sm text-muted">
                      {result.subjectName} ·{" "}
                      {result.percentage == null
                        ? "Chờ chấm điểm"
                        : `${result.percentage}%`}
                    </Text>
                  </Pressable>
                ))}
              </AppCard>
            ) : overview.error ? (
              <InlineError
                title="Chưa tải được kết quả"
                message={overview.error}
                onRetry={() => void overview.reload()}
              />
            ) : null}
            <AppButton
              label="Cập nhật thông tin"
              variant="ghost"
              onPress={() => {
                void exams.refresh();
                void overview.refresh();
                void notifications.refresh();
              }}
            />
          </View>
        ) : null}
        <View className="mt-6">
          <SectionLabel title="Lịch tuần này" caption={formatWeekRange(week)} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="-mx-5 mt-3"
            contentContainerClassName="gap-2 px-5"
          >
            {week.map((date) => {
              const key = dateKey(date);
              const selected = key === selectedDate;
              const today = key === dateKey(new Date());
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${weekdayLong(date)}, ${date.toLocaleDateString("vi-VN")}${today ? ", hôm nay" : ""}`}
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedDate(key)}
                  className={`h-[72px] w-14 items-center justify-center rounded-2xl border ${selected ? "border-brand-600 bg-brand-600" : today ? "border-brand-300 bg-brand-50" : "border-line bg-white"}`}
                >
                  <Text
                    className={`text-xs font-semibold ${selected ? "text-blue-100" : today ? "text-brand-700" : "text-subtle"}`}
                  >
                    {weekdayShort(date)}
                  </Text>
                  <Text
                    className={`mt-1 text-lg font-extrabold ${selected ? "text-white" : today ? "text-brand-700" : "text-ink"}`}
                  >
                    {date.getDate().toString().padStart(2, "0")}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View className="mt-7">
          <SectionLabel
            title="Lịch học tập"
            caption={formatSelectedDate(selectedDate)}
          />
          <AppCard className="mt-3 p-4">
            <Text className="text-sm leading-6 text-muted">
              Xem hạn bài tập và lịch kiểm tra từ hệ thống.
            </Text>
            <AppButton
              className="mt-3"
              label="Mở lịch học tập"
              onPress={onOpenCalendar}
            />
          </AppCard>
        </View>

        <View className="mt-7">
          <SectionLabel
            title="Cần chú ý"
            caption="Bài thi và thông báo mới nhất dành cho bạn"
          />
          {exams.isLoading || notifications.isLoading ? (
            <InlineLoading />
          ) : null}
          {exams.error ? (
            <InlineError
              title="Không thể tải bài thi"
              message={exams.error}
              onRetry={() => void exams.reload()}
            />
          ) : null}
          {notificationAction.error ? (
            <Text accessibilityRole="alert" className="text-sm text-red-700">
              {notificationAction.error}
            </Text>
          ) : null}
          {notifications.error ? (
            <InlineError
              title="Không thể tải thông báo"
              message={notifications.error}
              onRetry={() => void notifications.reload()}
            />
          ) : null}
          {!exams.isLoading &&
          !notifications.isLoading &&
          !exams.error &&
          !notifications.error &&
          !upcomingExams.length &&
          !recentNotifications.length ? (
            <InlineState
              icon="check-circle"
              title="Bạn đã cập nhật mọi thông tin"
              message="Hiện chưa có bài thi sắp tới hoặc thông báo mới."
            />
          ) : null}
          {upcomingExams.length || recentNotifications.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5 mt-4"
              contentContainerClassName="gap-3 px-5"
            >
              {upcomingExams.map((exam) => (
                <UpcomingExamCard
                  key={exam.id}
                  exam={exam}
                  onPress={() =>
                    onNavigate
                      ? onNavigate({ screen: "exam", examId: exam.id })
                      : onOpenExams()
                  }
                />
              ))}
              {recentNotifications.map((item) => (
                <HomeNotificationCard
                  key={item.id}
                  item={item}
                  onPress={() => {
                    if (!notificationAction.busy)
                      void notificationAction.run(() =>
                        notifications.open(item, onNavigate, {
                          screen: "activity",
                        }),
                      );
                  }}
                />
              ))}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

function UpcomingExamCard({
  exam,
  onPress,
}: {
  exam: Exam;
  onPress: () => void;
}) {
  const startsAt = new Date(exam.settings.startsAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Mở bài thi ${exam.title}`}
      onPress={onPress}
    >
      <AppCard className="w-80 max-w-[82vw] overflow-hidden p-4">
        <View className="absolute bottom-0 left-0 top-0 w-1.5 bg-brand-500" />
        <View className="flex-row items-center justify-between">
          <View className="size-10 items-center justify-center rounded-xl bg-brand-50">
            <Feather name="edit-3" size={18} color={colors.brand[600]} />
          </View>
          <Text className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
            Bài thi
          </Text>
        </View>
        <Text
          className="mt-4 text-base font-extrabold text-ink"
          numberOfLines={1}
        >
          {exam.title}
        </Text>
        <Text
          className="mt-1 text-sm font-semibold text-brand-700"
          numberOfLines={1}
        >
          {exam.subjectName} · {exam.className}
        </Text>
        <Text className="mt-2 text-sm leading-5 text-muted">
          {startsAt.toLocaleString("vi-VN", {
            weekday: "short",
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          })}{" "}
          · {exam.settings.durationMinutes} phút
        </Text>
      </AppCard>
    </Pressable>
  );
}

function HomeNotificationCard({
  item,
  onPress,
}: {
  item: PortalNotification;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Mở thông báo ${item.title}`}
      onPress={onPress}
    >
      <AppCard className="w-80 max-w-[82vw] p-4">
        <View className="flex-row items-center justify-between">
          <View className="size-10 items-center justify-center rounded-xl bg-violet-50">
            <Feather name="bell" size={18} color="#7c3aed" />
          </View>
          {!item.readAt ? (
            <Text className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
              Mới
            </Text>
          ) : null}
        </View>
        <Text
          className="mt-4 text-base font-extrabold text-ink"
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Text className="mt-1 text-sm leading-5 text-muted" numberOfLines={2}>
          {item.message}
        </Text>
        <Text className="mt-2 text-sm font-semibold text-brand-700">
          {item.senderName} · {formatRelativeTime(item.createdAt)}
        </Text>
      </AppCard>
    </Pressable>
  );
}

function InlineLoading() {
  return (
    <AppCard className="mt-3 flex-row items-center gap-3 p-4">
      <View className="size-9 items-center justify-center rounded-xl bg-brand-50">
        <ActivityIndicator size="small" color={colors.brand[600]} />
      </View>
      <Text className="text-base font-semibold text-muted">
        Đang tải thông tin quan trọng...
      </Text>
    </AppCard>
  );
}

function InlineError({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <AppCard className="mt-3 p-4">
      <View className="flex-row items-start gap-3">
        <Feather name="wifi-off" size={19} color="#dc2626" />
        <View className="flex-1">
          <Text className="text-base font-bold text-ink">{title}</Text>
          <Text className="mt-1 text-sm leading-5 text-muted">{message}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        className="mt-3 min-h-11 items-center justify-center self-start rounded-xl bg-brand-50 px-4"
      >
        <Text className="text-sm font-bold text-brand-700">Thử lại</Text>
      </Pressable>
    </AppCard>
  );
}

function InlineState({
  icon,
  title,
  message,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  message: string;
}) {
  return (
    <AppCard className="mt-3 flex-row items-start gap-3 p-4">
      <View className="size-11 items-center justify-center rounded-xl bg-brand-50">
        <Feather name={icon} size={20} color={colors.brand[600]} />
      </View>
      <View className="flex-1">
        <Text className="text-base font-bold text-ink">{title}</Text>
        <Text className="mt-1 text-sm leading-5 text-muted">{message}</Text>
      </View>
    </AppCard>
  );
}

function StaffHome({
  accessToken,
  onOpenMenu,
}: {
  accessToken: string;
  onOpenMenu: () => void;
}) {
  const { user } = useAuth();
  const { data, error, isLoading, reload } = useAsyncData(
    () => learningApi.getDashboard(accessToken),
    [accessToken],
  );
  return (
    <Screen scrollable className="pb-32 pt-4">
      <AppHeader
        eyebrow={user?.role === "ADMIN" ? "Không gian quản trị" : greeting()}
        title={firstName(user?.fullName)}
        userName={user?.fullName}
        imageUrl={user?.avatarUrl}
        onMenu={onOpenMenu}
      />
      <View className="mt-8 flex-row items-center gap-2">
        <View className="h-1.5 w-6 rounded-full bg-orange-400" />
        <Text className="text-xs font-semibold text-muted">
          Những việc cần ưu tiên được gom lại ở đây.
        </Text>
      </View>
      {isLoading ? (
        <ScreenState loading />
      ) : error ? (
        <ScreenState
          icon="wifi-off"
          title="Chưa tải được dashboard"
          message={error}
          onRetry={() => void reload()}
        />
      ) : data ? (
        <View className="mt-8 gap-9">
          <View>
            <SectionLabel
              title="Tổng quan"
              caption={
                [data.academicContext.term, data.academicContext.academicYear]
                  .filter(Boolean)
                  .join(" · ") || "Dữ liệu hiện tại"
              }
            />
            <View className="mt-4 gap-3">
              {data.metrics.map((metric, index) => (
                <MetricRow key={metric.key} metric={metric} index={index} />
              ))}
            </View>
          </View>
          <View>
            <SectionLabel
              title="Cần bạn chú ý"
              caption="Sắp xếp theo mức độ ưu tiên"
            />
            {data.attention.length ? (
              <AppCard className="mt-4 px-5 py-2">
                {data.attention.map((item, index) => (
                  <View key={item.key}>
                    {index ? <DashedDivider /> : null}
                    <View className="flex-row gap-4 py-4">
                      <View
                        className={`mt-1 size-2 rounded-full ${item.severity === "critical" ? "bg-red-400" : item.severity === "warning" ? "bg-orange-400" : "bg-brand-400"}`}
                      />
                      <View className="flex-1">
                        <Text className="text-sm font-bold text-ink">
                          {item.title}
                        </Text>
                        <Text className="mt-1 text-xs leading-5 text-muted">
                          {item.description}
                        </Text>
                      </View>
                      <Text className="text-base font-extrabold text-ink">
                        {item.count}
                      </Text>
                    </View>
                  </View>
                ))}
              </AppCard>
            ) : (
              <ScreenState
                title="Mọi thứ đang ổn"
                message="Hiện không có công việc nào cần xử lý gấp."
                icon="check-circle"
              />
            )}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

function ParentHome({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { user } = useAuth();
  return (
    <Screen scrollable className="pb-32 pt-4">
      <AppHeader
        eyebrow={greeting()}
        title={firstName(user?.fullName)}
        userName={user?.fullName}
        imageUrl={user?.avatarUrl}
        onMenu={onOpenMenu}
      />
      <View className="mt-10">
        <SectionLabel
          title="Đồng hành nhẹ nhàng"
          caption="Thông tin học tập của con được tổ chức trong tab Lớp học."
        />
        <ScreenState
          icon="heart"
          title="Chào mừng đến EStude"
          message="Bạn có thể theo dõi lớp học, kết quả và hoạt động gần đây của con."
        />
      </View>
    </Screen>
  );
}

function MetricRow({
  metric,
  index,
}: {
  metric: DashboardMetric;
  index: number;
}) {
  return (
    <AppCard className="flex-row items-center p-5">
      <View className={`h-12 w-1 rounded-full ${accentClass(index)}`} />
      <View className="ml-4 flex-1">
        <Text className="text-sm font-semibold text-muted">{metric.label}</Text>
        <Text className="mt-1 text-xs text-subtle">{metric.helper}</Text>
      </View>
      <Text className="text-2xl font-extrabold text-ink">{metric.value}</Text>
    </AppCard>
  );
}

function SectionLabel({ title, caption }: { title: string; caption: string }) {
  return (
    <View>
      <Text className="text-xl font-extrabold tracking-tight text-ink">
        {title}
      </Text>
      <Text className="mt-1 text-sm leading-5 text-muted">{caption}</Text>
    </View>
  );
}

function accentClass(index: number) {
  return ["bg-brand-400", "bg-emerald-400", "bg-orange-400", "bg-yellow-400"][
    index % 4
  ];
}

function weekDays(reference: Date) {
  const start = new Date(
    reference.getFullYear(),
    reference.getMonth(),
    reference.getDate(),
    12,
  );
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const day = date.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function weekdayShort(date: Date) {
  return date.getDay() === 0 ? "CN" : `T${date.getDay() + 1}`;
}

function weekdayLong(date: Date) {
  return date.toLocaleDateString("vi-VN", { weekday: "long" });
}

function formatWeekRange(days: Date[]) {
  const first = days[0];
  const last = days.at(-1);
  if (!first || !last) return "Tuần hiện tại";
  return `${first.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })} – ${last.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" })}`;
}

function formatSelectedDate(key: string) {
  const date = new Date(`${key}T12:00:00`);
  return date.toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });
}

function formatRelativeTime(value: string) {
  const elapsedMinutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60_000),
  );
  if (elapsedMinutes < 1) return "Vừa xong";
  if (elapsedMinutes < 60) return `${elapsedMinutes} phút trước`;
  if (elapsedMinutes < 1_440)
    return `${Math.floor(elapsedMinutes / 60)} giờ trước`;
  return new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  });
}

function firstName(name?: string) {
  return name?.trim().split(/\s+/).at(-1) ?? "bạn";
}
function greeting() {
  const hour = new Date().getHours();
  return hour < 12
    ? "Chào buổi sáng"
    : hour < 18
      ? "Chào buổi chiều"
      : "Chào buổi tối";
}
