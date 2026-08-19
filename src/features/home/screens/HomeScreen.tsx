import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Screen } from "@/components/layout/Screen";
import { Avatar } from "@/components/ui/Avatar";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { useAuth } from "@/features/auth/context/AuthContext";
import { SectionTitle } from "@/features/home/components/SectionTitle";
import { StatCard } from "@/features/home/components/StatCard";
import { colors } from "@/theme/colors";

type TabName = "home" | "calendar" | "courses" | "profile";

const tabs: { id: TabName; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { id: "home", label: "Trang chủ", icon: "home" },
  { id: "calendar", label: "Lịch học", icon: "calendar" },
  { id: "courses", label: "Lớp học", icon: "book-open" },
  { id: "profile", label: "Cá nhân", icon: "user" },
];

export function HomeScreen() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabName>("home");
  const isTeacher = user?.role === "TEACHER";

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Chào buổi sáng";
    if (hour < 18) return "Chào buổi chiều";
    return "Chào buổi tối";
  }, []);

  if (!user) return null;

  return (
    <View className="flex-1 bg-canvas">
      <Screen scrollable className="pb-28 pt-3">
        <View className="flex-row items-center justify-between">
          <BrandLogo />
          <View className="flex-row items-center gap-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Thông báo"
              className="size-11 items-center justify-center rounded-2xl border border-brand-100 bg-white"
            >
              <Feather name="bell" size={20} color={colors.ink} />
              <View className="absolute right-3 top-3 size-2 rounded-full border border-white bg-brand-600" />
            </Pressable>
            <Avatar name={user.fullName} imageUrl={user.avatarUrl} size="sm" />
          </View>
        </View>

        {activeTab === "home" ? (
          <HomeContent greeting={greeting} isTeacher={isTeacher} name={user.fullName} />
        ) : activeTab === "profile" ? (
          <ProfileContent name={user.fullName} accountName={user.accountName} role={user.role} onLogout={logout} />
        ) : (
          <PlaceholderContent tab={tabs.find((tab) => tab.id === activeTab)!} />
        )}
      </Screen>

      <BottomTabBar activeTab={activeTab} onChange={setActiveTab} />
    </View>
  );
}

function HomeContent({ greeting, isTeacher, name }: { greeting: string; isTeacher: boolean; name: string }) {
  const firstName = name.trim().split(/\s+/).at(-1) ?? name;
  return (
    <View>
      <View className="mt-8">
        <Text className="text-base font-medium text-muted">{greeting},</Text>
        <Text className="mt-1 text-3xl font-extrabold tracking-tight text-ink">{firstName} 👋</Text>
      </View>

      <AppCard className="mt-7 overflow-hidden bg-brand-600 p-5">
        <View className="absolute -right-8 -top-10 size-36 rounded-full bg-brand-400 opacity-40" />
        <View className="absolute -bottom-12 right-14 size-24 rounded-full border-[14px] border-brand-500" />
        <Text className="text-sm font-semibold text-brand-100">{isTeacher ? "Lớp học tiếp theo" : "Buổi học tiếp theo"}</Text>
        <Text className="mt-2 text-2xl font-extrabold text-white">
          {isTeacher ? "Lập trình Web" : "Cơ sở dữ liệu"}
        </Text>
        <View className="mt-5 flex-row items-center gap-5">
          <View className="flex-row items-center gap-2">
            <Feather name="clock" size={16} color={colors.white} />
            <Text className="text-sm font-medium text-white">08:00 - 10:00</Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Feather name="map-pin" size={16} color={colors.white} />
            <Text className="text-sm font-medium text-white">H.3.01</Text>
          </View>
        </View>
      </AppCard>

      {isTeacher ? <TeacherDashboard /> : <StudentDashboard />}
    </View>
  );
}

function TeacherDashboard() {
  return (
    <View className="mt-8 gap-7">
      <View className="flex-row gap-3">
        <StatCard icon="users" value="84" label="Sinh viên" tone="blue" />
        <StatCard icon="clipboard" value="12" label="Bài cần chấm" tone="orange" />
      </View>

      <View>
        <SectionTitle title="Công việc cần xử lý" action="Xem tất cả" />
        <AppCard className="mt-4 gap-4 p-4">
          <TaskRow icon="file-text" title="Chấm bài thực hành tuần 2" subtitle="Lập trình Web · 12 bài nộp" badge="Mới" />
          <View className="h-px bg-brand-50" />
          <TaskRow icon="calendar" title="Điểm danh lớp DHCNTT17A" subtitle="Hôm nay · 08:00" />
        </AppCard>
      </View>

      <View>
        <SectionTitle title="Thao tác nhanh" />
        <View className="mt-4 flex-row gap-3">
          <QuickAction icon="edit-3" label="Tạo bài tập" />
          <QuickAction icon="check-square" label="Điểm danh" />
          <QuickAction icon="send" label="Thông báo" />
        </View>
      </View>
    </View>
  );
}

function StudentDashboard() {
  return (
    <View className="mt-8 gap-7">
      <View className="flex-row gap-3">
        <StatCard icon="award" value="8.4" label="Điểm trung bình" tone="green" />
        <StatCard icon="check-circle" value="75%" label="Tiến độ học tập" tone="blue" />
      </View>

      <View>
        <SectionTitle title="Việc cần hoàn thành" action="Xem tất cả" />
        <AppCard className="mt-4 gap-4 p-4">
          <TaskRow icon="edit-3" title="Bài tập truy vấn SQL" subtitle="Cơ sở dữ liệu · Hạn nộp: Thứ sáu" badge="2 ngày" />
          <View className="h-px bg-brand-50" />
          <TaskRow icon="book-open" title="Ôn tập chương 3" subtitle="Lập trình Web · 6 nội dung" />
        </AppCard>
      </View>

      <View>
        <SectionTitle title="Tiến độ tuần này" />
        <AppCard className="mt-4 p-5">
          <View className="flex-row items-end justify-between">
            {[45, 70, 40, 85, 60, 95, 30].map((height, index) => (
              <View key={index} className="items-center gap-2">
                <View className="h-24 w-5 justify-end rounded-full bg-brand-50">
                  <View style={{ height: `${height}%` }} className="rounded-full bg-brand-600" />
                </View>
                <Text className="text-[10px] font-semibold text-muted">{["T2", "T3", "T4", "T5", "T6", "T7", "CN"][index]}</Text>
              </View>
            ))}
          </View>
        </AppCard>
      </View>
    </View>
  );
}

function TaskRow({
  icon,
  title,
  subtitle,
  badge,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  subtitle: string;
  badge?: string;
}) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="size-11 items-center justify-center rounded-2xl bg-brand-50">
        <Feather name={icon} size={19} color={colors.brand[600]} />
      </View>
      <View className="flex-1">
        <Text className="text-sm font-bold text-ink" numberOfLines={1}>{title}</Text>
        <Text className="mt-1 text-xs text-muted" numberOfLines={1}>{subtitle}</Text>
      </View>
      {badge ? <Text className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{badge}</Text> : null}
    </View>
  );
}

function QuickAction({ icon, label }: { icon: keyof typeof Feather.glyphMap; label: string }) {
  return (
    <Pressable className="flex-1 items-center gap-2 rounded-2xl border border-brand-100 bg-white px-2 py-4 active:bg-brand-50">
      <View className="size-10 items-center justify-center rounded-2xl bg-brand-50">
        <Feather name={icon} size={18} color={colors.brand[600]} />
      </View>
      <Text className="text-center text-xs font-semibold text-ink">{label}</Text>
    </Pressable>
  );
}

function PlaceholderContent({ tab }: { tab: (typeof tabs)[number] }) {
  return (
    <View className="flex-1 items-center justify-center py-28">
      <View className="size-16 items-center justify-center rounded-3xl bg-brand-100">
        <Feather name={tab.icon} size={26} color={colors.brand[600]} />
      </View>
      <Text className="mt-5 text-xl font-extrabold text-ink">{tab.label}</Text>
      <Text className="mt-2 text-center text-base text-muted">Tính năng này sẽ sớm được cập nhật.</Text>
    </View>
  );
}

function ProfileContent({
  name,
  accountName,
  role,
  onLogout,
}: {
  name: string;
  accountName: string;
  role: string;
  onLogout: () => Promise<void>;
}) {
  return (
    <View className="mt-10 items-center">
      <Avatar name={name} size="lg" />
      <Text className="mt-4 text-xl font-extrabold text-ink">{name}</Text>
      <Text className="mt-1 text-sm text-muted">@{accountName} · {role === "TEACHER" ? "Giáo viên" : "Sinh viên"}</Text>
      <AppCard className="mt-8 w-full gap-4 p-5">
        <Text className="text-base font-bold text-ink">Tài khoản</Text>
        <View className="h-px bg-brand-50" />
        <Pressable className="flex-row items-center justify-between"><Text className="text-base text-ink">Cài đặt thông báo</Text><Feather name="chevron-right" size={20} color={colors.muted} /></Pressable>
        <View className="h-px bg-brand-50" />
        <Pressable className="flex-row items-center justify-between"><Text className="text-base text-ink">Bảo mật</Text><Feather name="chevron-right" size={20} color={colors.muted} /></Pressable>
      </AppCard>
      <AppButton label="Đăng xuất" variant="secondary" className="mt-6" onPress={() => void onLogout()} />
    </View>
  );
}

function BottomTabBar({ activeTab, onChange }: { activeTab: TabName; onChange: (tab: TabName) => void }) {
  return (
    <View className="absolute bottom-0 left-0 right-0 border-t border-brand-100 bg-white px-3 pb-5 pt-3">
      <View className="flex-row justify-around">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => onChange(tab.id)}
              className="min-w-16 items-center gap-1 rounded-xl py-1"
            >
              <Feather name={tab.icon} size={21} color={isActive ? colors.brand[600] : colors.muted} />
              <Text className={`text-[11px] font-semibold ${isActive ? "text-brand-600" : "text-muted"}`}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
