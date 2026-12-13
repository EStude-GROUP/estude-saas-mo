import { readableNotificationText } from "@/features/engagement/notification-view";
import type { StudentNavigate } from "@/navigation/student-routes";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  View,
} from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { Icon, type IconName } from "@/components/ui/Icon";

import { AppHeader } from "@/components/layout/AppHeader";
import { HorizontalCarousel } from "@/components/ui/HorizontalCarousel";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import { WeekAgenda } from "@/features/learning/components/WeekAgenda";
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

  const [refreshing, setRefreshing] = useState(false);
  const [calendarKey, setCalendarKey] = useState(0);
  async function refreshAll() {
    setRefreshing(true);
    setCalendarKey((key) => key + 1);
    try {
      await Promise.all([
        exams.refresh(),
        overview.refresh(),
        notifications.refresh(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }
  const recentResults = overview.data?.examResults.slice(0, 3) ?? [];
  const { primary } = useSchoolTheme();

  return (
    <Screen
      scrollable
      className="pb-36 pt-4"
      scrollViewProps={{
        nestedScrollEnabled: true,
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refreshAll()}
            tintColor={primary}
            colors={[primary]}
          />
        ),
      }}
    >
      {/* School-colour hero, full width behind the header. */}
      <View
        className={`-mx-5 -mt-4 overflow-hidden rounded-b-[32px] bg-brand-700 px-5 pt-5 ${onNavigate ? "pb-16" : "pb-8"}`}
      >
        <View
          pointerEvents="none"
          className="absolute -right-14 -top-20 size-56 rounded-full bg-brand-500"
        />
        <View
          pointerEvents="none"
          className="absolute -bottom-12 -left-10 size-32 rounded-full bg-brand-600"
        />
        <View className="w-full max-w-3xl self-center">
          <View className="mb-5 flex-row items-center border-b border-white/15 pb-4">
            <BrandLogo inverse />
          </View>
          <AppHeader
            inverse
            onMenu={onOpenMenu}
            title={user?.fullName ?? "Học sinh"}
            subtitle={`Mã HS: ${user?.accountName ?? ""}`}
            compactTitle
            userName={user?.fullName}
            imageUrl={user?.avatarUrl}
            onNotification={onOpenNotifications}
            unreadCount={unreadCount}
            onAvatarPress={onOpenProfile}
          />
        </View>
      </View>

      <View className="w-full max-w-3xl self-center">
        {onNavigate ? (
          <View
            accessibilityLabel="Truy cập nhanh"
            className="-mt-11 flex-row flex-wrap rounded-3xl border border-line bg-white px-2 py-3 shadow-lg"
          >
            {quickLinks.map((item) => (
              <QuickLink
                key={item.screen}
                item={item}
                onPress={() => onNavigate({ screen: item.screen })}
              />
            ))}
          </View>
        ) : null}

        <View className="mt-8">
          <SectionHeader
            title="Cần chú ý"
            caption="Bài thi sắp tới và thông báo mới nhất"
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
            <Text
              accessibilityRole="alert"
              variant="label"
              className="mt-3 font-normal text-red-700"
            >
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
            <HorizontalCarousel>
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
            </HorizontalCarousel>
          ) : null}
        </View>

        <View className="mt-8">
          <WeekAgenda
            refreshKey={calendarKey}
            accessToken={accessToken}
            onOpenCalendar={onOpenCalendar}
            onOpenEvent={(event) => {
              if (onNavigate) {
                onNavigate(
                  event.type === "EXAM"
                    ? { screen: "exam", examId: event.sourceId }
                    : { screen: "assignment", assignmentId: event.sourceId },
                );
              } else onOpenCalendar();
            }}
          />
        </View>

        {onNavigate ? (
          <View className="mt-8">
            <SectionHeader
              title="Kết quả gần đây"
              actionLabel={recentResults.length ? "Sổ điểm" : undefined}
              onAction={() => onNavigate({ screen: "grades" })}
            />
            {overview.data ? (
              recentResults.length ? (
                <AppCard className="mt-3 px-4 py-1">
                  {recentResults.map((result, index) => (
                    <Pressable
                      key={result.id}
                      accessibilityRole="button"
                      onPress={() =>
                        onNavigate({ screen: "attempt", attemptId: result.id })
                      }
                      className={`flex-row items-center gap-3 py-3 ${index ? "border-t border-line" : ""}`}
                    >
                      <View className="flex-1">
                        <Text
                          variant="body"
                          className="font-semibold text-ink"
                          numberOfLines={1}
                        >
                          {result.title}
                        </Text>
                        <Text
                          variant="caption"
                          className="mt-0.5 text-muted"
                          numberOfLines={1}
                        >
                          {result.subjectName}
                        </Text>
                      </View>
                      <View
                        className={`rounded-full px-3 py-1 ${result.percentage == null ? "bg-slate-100" : "bg-brand-50"}`}
                      >
                        <Text
                          variant="caption"
                          className={`font-bold ${result.percentage == null ? "text-muted" : "text-brand-700"}`}
                        >
                          {result.percentage == null
                            ? "Chờ chấm"
                            : `${result.percentage}%`}
                        </Text>
                      </View>
                      <Icon
                        name="chevron-right"
                        size={18}
                        color={colors.subtle}
                      />
                    </Pressable>
                  ))}
                </AppCard>
              ) : (
                <InlineState
                  icon="award"
                  title="Chưa có kết quả bài thi"
                  message="Kết quả sẽ hiện ở đây sau khi bạn nộp bài và được chấm điểm."
                />
              )
            ) : overview.error ? (
              <InlineError
                title="Chưa tải được kết quả"
                message={overview.error}
                onRetry={() => void overview.reload()}
              />
            ) : (
              <InlineLoading />
            )}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

// Only screens the bottom tab bar doesn't already reach (Lớp học, Study Coach, Lộ trình are tabs).
const quickLinks = [
  { screen: "assignments", label: "Bài tập", icon: "file-text" },
  { screen: "exams", label: "Bài thi", icon: "clipboard" },
  { screen: "grades", label: "Sổ điểm", icon: "bar-chart-2" },
  { screen: "review", label: "Ôn bài thi", icon: "target" },
  { screen: "mastery", label: "Năng lực", icon: "award" },
  { screen: "flashcards", label: "Thẻ ghi nhớ", icon: "layers" },
] as const;

function QuickLink({
  item,
  onPress,
}: {
  item: (typeof quickLinks)[number];
  onPress: () => void;
}) {
  const { onPrimary } = useSchoolTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      onPress={onPress}
      style={{ width: "33.333%" }}
      className="items-center gap-2 rounded-2xl px-1 py-3 active:bg-brand-50"
    >
      <View className="size-12 items-center justify-center rounded-2xl bg-brand-600 shadow-sm">
        <Icon name={item.icon} size={22} color={onPrimary} />
      </View>
      <Text variant="label" className="text-center text-ink" numberOfLines={1}>
        {item.label}
      </Text>
    </Pressable>
  );
}

function SectionHeader({
  title,
  caption,
  actionLabel,
  onAction,
}: {
  title: string;
  caption?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { primary } = useSchoolTheme();
  return (
    <View className="flex-row items-end justify-between gap-3">
      <View className="flex-1">
        <Text variant="heading" className="text-ink">
          {title}
        </Text>
        {caption ? (
          <Text variant="caption" className="mt-0.5 text-muted">
            {caption}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={onAction}
          className="flex-row items-center gap-0.5 py-1"
        >
          <Text variant="label" className="text-brand-600">
            {actionLabel}
          </Text>
          <Icon name="chevron-right" size={16} color={primary} />
        </Pressable>
      ) : null}
    </View>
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
  const { primary } = useSchoolTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Mở bài thi ${exam.title}`}
      onPress={onPress}
    >
      <AppCard className="min-h-[196px] w-80 max-w-[82vw] overflow-hidden p-4">
        <View className="absolute bottom-0 left-0 top-0 w-1.5 bg-brand-500" />
        <View className="flex-row items-center justify-between">
          <View className="size-10 items-center justify-center rounded-xl bg-brand-50">
            <Icon name="edit-3" size={18} color={primary} />
          </View>
          <Text
            variant="caption"
            className="rounded-full bg-amber-50 px-3 py-1 font-bold text-amber-700"
          >
            Bài thi
          </Text>
        </View>
        <Text
          variant="body"
          className="mt-4 font-extrabold text-ink"
          numberOfLines={1}
        >
          {exam.title}
        </Text>
        <Text
          variant="label"
          className="mt-1 font-semibold text-brand-700"
          numberOfLines={1}
        >
          {exam.subjectName} · {exam.className}
        </Text>
        <Text variant="label" className="font-normal mt-2 text-muted">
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
  const { primary } = useSchoolTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Mở thông báo ${item.title}`}
      onPress={onPress}
    >
      <AppCard className="min-h-[196px] w-80 max-w-[82vw] p-4">
        <View className="flex-row items-center justify-between">
          <View className="size-10 items-center justify-center rounded-xl bg-brand-50">
            <Icon name="bell" size={18} color={primary} />
          </View>
          {!item.readAt ? (
            <Text
              variant="caption"
              className="rounded-full bg-brand-50 px-3 py-1 font-bold text-brand-700"
            >
              Mới
            </Text>
          ) : null}
        </View>
        <Text
          variant="body"
          className="mt-4 font-extrabold text-ink"
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Text
          variant="label"
          className="font-normal mt-1 text-muted"
          numberOfLines={2}
        >
          {readableNotificationText(item.message)}
        </Text>
        <Text variant="label" className="mt-2 font-semibold text-brand-700">
          {item.senderName} · {formatRelativeTime(item.createdAt)}
        </Text>
      </AppCard>
    </Pressable>
  );
}

function InlineLoading() {
  const { primary } = useSchoolTheme();
  return (
    <AppCard className="mt-3 flex-row items-center gap-3 p-4">
      <View className="size-9 items-center justify-center rounded-xl bg-brand-50">
        <ActivityIndicator size="small" color={primary} />
      </View>
      <Text variant="body" className="font-semibold text-muted">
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
        <Icon name="wifi-off" size={19} color="#dc2626" />
        <View className="flex-1">
          <Text variant="body" className="font-bold text-ink">
            {title}
          </Text>
          <Text variant="label" className="font-normal mt-1 text-muted">
            {message}
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        className="mt-3 min-h-11 items-center justify-center self-start rounded-xl bg-brand-50 px-4"
      >
        <Text variant="label" className="font-bold text-brand-700">
          Thử lại
        </Text>
      </Pressable>
    </AppCard>
  );
}

function InlineState({
  icon,
  title,
  message,
}: {
  icon: IconName;
  title: string;
  message: string;
}) {
  const { primary } = useSchoolTheme();
  return (
    <AppCard className="mt-3 flex-row items-start gap-3 p-4">
      <View className="size-11 items-center justify-center rounded-xl bg-brand-50">
        <Icon name={icon} size={20} color={primary} />
      </View>
      <View className="flex-1">
        <Text variant="body" className="font-bold text-ink">
          {title}
        </Text>
        <Text variant="label" className="font-normal mt-1 text-muted">
          {message}
        </Text>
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
        <Text variant="caption" className="font-semibold text-muted">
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
                        <Text variant="label" className="font-bold text-ink">
                          {item.title}
                        </Text>
                        <Text variant="caption" className="mt-1 text-muted">
                          {item.description}
                        </Text>
                      </View>
                      <Text variant="body" className="font-extrabold text-ink">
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
        <Text variant="label" className="font-semibold text-muted">
          {metric.label}
        </Text>
        <Text variant="caption" className="mt-1 text-subtle">
          {metric.helper}
        </Text>
      </View>
      <Text variant="title" className="font-extrabold text-ink">
        {metric.value}
      </Text>
    </AppCard>
  );
}

function SectionLabel({ title, caption }: { title: string; caption: string }) {
  return (
    <View>
      <Text
        variant="heading"
        className="font-extrabold tracking-tight text-ink"
      >
        {title}
      </Text>
      <Text variant="label" className="font-normal mt-1 text-muted">
        {caption}
      </Text>
    </View>
  );
}

function accentClass(index: number) {
  return ["bg-brand-400", "bg-emerald-400", "bg-orange-400", "bg-yellow-400"][
    index % 4
  ];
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
