import { useEffect, useState } from "react";
import { LayoutAnimation, Modal, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SplashScreen } from "@/features/auth/screens/SplashScreen";
import { LoginScreen } from "@/features/auth/screens/LoginScreen";
import { useAuth } from "@/features/auth/context/AuthContext";
import { HomeScreen } from "@/features/home/screens/HomeScreen";
import { ChatScreen } from "@/features/learning/screens/ChatScreen";
import { CoursesScreen } from "@/features/learning/screens/CoursesScreen";
import { ExamsScreen } from "@/features/learning/screens/ExamsScreen";
import { CalendarScreen } from "@/features/learning/screens/CalendarScreen";
import { ProfileScreen } from "@/features/profile/screens/ProfileScreen";
import { ActivityScreen } from "@/features/engagement/screens/ActivityScreen";
import { FlashcardsScreen } from "@/features/study-coach/screens/FlashcardsScreen";
import { StudyCoachQuizScreen } from "@/features/study-coach/screens/StudyCoachQuizScreen";
import { StudyCoachHomeScreen } from "@/features/study-coach/screens/StudyCoachHomeScreen";
import { StudyCoachMasteryScreen } from "@/features/study-coach/screens/StudyCoachMasteryScreen";
import { StudyCoachInsightsScreen } from "@/features/study-coach/screens/StudyCoachInsightsScreen";
import { StudyCoachMaterialDetailScreen } from "@/features/study-coach/screens/StudyCoachMaterialDetailScreen";
import { StudyCoachKnowledgeMapScreen } from "@/features/study-coach/screens/StudyCoachKnowledgeMapScreen";
import { colors } from "@/theme/colors";
import { AppText as Text } from "@/components/ui/Typography";
import type { UserRole } from "@/types/auth";

type TabName = "home" | "courses" | "exams" | "calendar" | "chat" | "activity" | "study-coach" | "study-material" | "knowledge-map" | "flashcards" | "study-quiz" | "mastery" | "insights" | "profile";
const studentOnlyTabs = new Set<TabName>([
  "calendar",
  "study-coach",
  "study-material",
  "knowledge-map",
  "flashcards",
  "study-quiz",
  "mastery",
  "insights",
]);
const tabs: Array<{ id: TabName; label: string; icon: keyof typeof Feather.glyphMap }> = [
  { id: "home", label: "Trang chủ", icon: "home" },
  { id: "courses", label: "Lớp học", icon: "book-open" },
  { id: "exams", label: "Bài thi", icon: "edit-3" },
  { id: "calendar", label: "Lịch", icon: "calendar" },
  { id: "activity", label: "Thông báo", icon: "bell" },
  { id: "profile", label: "Cá nhân", icon: "user" },
];

export function AppNavigator() {
  const { user, isRestoring } = useAuth();
  const [activeTab, setActiveTab] = useState<TabName>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [examMode, setExamMode] = useState(false);
  const [calendarExamId, setCalendarExamId] = useState<string | null>(null);
  const [studyMaterialId, setStudyMaterialId] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab("home");
    setMenuOpen(false);
    setExamMode(false);
    setCalendarExamId(null);
    setStudyMaterialId(null);
  }, [user?.id, user?.role]);

  if (isRestoring) return <SplashScreen />;
  if (!user) return <LoginScreen />;

  const openMenu = () => setMenuOpen(true);
  const displayedTab = user.role !== "STUDENT" && studentOnlyTabs.has(activeTab)
    ? "home"
    : activeTab;
  return (
    <View className="flex-1 bg-canvas">
      {displayedTab === "home" ? <HomeScreen onOpenMenu={openMenu} onOpenNotifications={() => setActiveTab("activity")} onOpenExams={() => setActiveTab("exams")} onOpenCalendar={() => setActiveTab("calendar")} onOpenProfile={() => setActiveTab("profile")} /> : null}
      {displayedTab === "courses" ? <CoursesScreen /> : null}
      {displayedTab === "exams" ? <ExamsScreen onExamModeChange={setExamMode} initialExamId={calendarExamId} onDeepLinkHandled={() => setCalendarExamId(null)} /> : null}
      {displayedTab === "calendar" ? <CalendarScreen onOpenExam={(id) => { setCalendarExamId(id); setActiveTab("exams"); }} /> : null}
      {displayedTab === "chat" ? <ChatScreen /> : null}
      {displayedTab === "activity" ? <ActivityScreen /> : null}
      {displayedTab === "study-coach" ? <StudyCoachHomeScreen onFlashcards={() => { setStudyMaterialId(null); setActiveTab("flashcards"); }} onQuiz={() => { setStudyMaterialId(null); setActiveTab("study-quiz"); }} onMastery={() => { setStudyMaterialId(null); setActiveTab("mastery"); }} onInsights={() => { setStudyMaterialId(null); setActiveTab("insights"); }} onMaterial={(id) => { setStudyMaterialId(id); setActiveTab("study-material"); }} /> : null}
      {displayedTab === "study-material" && studyMaterialId ? <StudyCoachMaterialDetailScreen materialId={studyMaterialId} onBack={() => setActiveTab("study-coach")} onMap={() => setActiveTab("knowledge-map")} onFlashcards={() => setActiveTab("flashcards")} onQuiz={() => setActiveTab("study-quiz")} onMastery={() => setActiveTab("mastery")} onInsights={() => setActiveTab("insights")} /> : null}
      {displayedTab === "knowledge-map" && studyMaterialId ? <StudyCoachKnowledgeMapScreen materialId={studyMaterialId} onBack={() => setActiveTab("study-material")} /> : null}
      {displayedTab === "flashcards" ? <FlashcardsScreen documentId={studyMaterialId ?? undefined} onBack={() => setActiveTab(studyMaterialId ? "study-material" : "study-coach")} /> : null}
      {displayedTab === "study-quiz" ? <StudyCoachQuizScreen documentId={studyMaterialId ?? undefined} onBack={() => setActiveTab(studyMaterialId ? "study-material" : "study-coach")} /> : null}
      {displayedTab === "mastery" ? <StudyCoachMasteryScreen documentId={studyMaterialId ?? undefined} onBack={() => setActiveTab(studyMaterialId ? "study-material" : "study-coach")} onQuiz={() => setActiveTab("study-quiz")} /> : null}
      {displayedTab === "insights" ? <StudyCoachInsightsScreen initialDocumentId={studyMaterialId ?? undefined} onBack={() => setActiveTab(studyMaterialId ? "study-material" : "study-coach")} onFlashcards={() => setActiveTab("flashcards")} onQuiz={() => setActiveTab("study-quiz")} onMastery={() => setActiveTab("mastery")} /> : null}
      {displayedTab === "profile" ? <ProfileScreen onOpenMenu={openMenu} /> : null}
      {!examMode ? <BottomTabBar activeTab={displayedTab} role={user.role} onChange={setActiveTab} /> : null}
      <MoreMenu open={menuOpen} role={user.role} onClose={() => setMenuOpen(false)} onNavigate={(tab) => { setMenuOpen(false); setActiveTab(tab); }} />
    </View>
  );
}

function BottomTabBar({ activeTab, role, onChange }: { activeTab: TabName; role: UserRole; onChange: (tab: TabName) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="absolute bottom-0 left-0 right-0 px-2" pointerEvents="box-none" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
      <View className="flex-row justify-around rounded-[28px] bg-white px-2 py-2 shadow-lg">
        {tabs.filter((tab) => tab.id !== "calendar" || role === "STUDENT").map((tab) => {
          const active = activeTab === tab.id;
          return <Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: active }} onPress={() => { LayoutAnimation.configureNext({ duration: 160, update: { type: LayoutAnimation.Types.easeInEaseOut }, create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity }, delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity } }); onChange(tab.id); }} className={`h-12 flex-row items-center justify-center rounded-full ${active ? "bg-brand-600 px-3" : "w-11"}`}><Feather name={tab.icon} size={20} color={active ? colors.white : colors.subtle} />{active ? <Text className="ml-1.5 text-xs font-bold text-white">{tab.label}</Text> : null}</Pressable>;
        })}
      </View>
    </View>
  );
}

const menuByRole: Record<UserRole, Array<{ icon: keyof typeof Feather.glyphMap; label: string; target: TabName }>> = {
  STUDENT: [
    { icon: "calendar", label: "Lịch học tập", target: "calendar" },
    { icon: "cpu", label: "AI Study Coach", target: "study-coach" },
    { icon: "help-circle", label: "Quiz AI Study Coach", target: "study-quiz" },
    { icon: "layers", label: "Ôn tập bằng Flashcards", target: "flashcards" },
    { icon: "message-circle", label: "Trao đổi lớp học", target: "chat" },
    { icon: "bell", label: "Điểm danh và thông báo", target: "activity" },
    { icon: "bar-chart-2", label: "Điểm và phân tích học tập", target: "exams" },
    { icon: "download", label: "Học liệu đã lưu", target: "courses" },
    { icon: "shield", label: "Bảo mật tài khoản", target: "profile" },
  ],
  TEACHER: [
    { icon: "message-circle", label: "Trao đổi lớp học", target: "chat" },
    { icon: "check-circle", label: "Điểm danh và gửi thông báo", target: "activity" },
    { icon: "users", label: "Danh sách học sinh", target: "courses" },
    { icon: "folder", label: "Thư viện học liệu", target: "courses" },
    { icon: "help-circle", label: "Ngân hàng câu hỏi", target: "exams" },
    { icon: "sliders", label: "Thiết lập bài thi", target: "profile" },
  ],
  ADMIN: [
    { icon: "bell", label: "Thông báo tính năng tự động", target: "activity" },
    { icon: "users", label: "Người dùng và tài khoản", target: "home" },
    { icon: "calendar", label: "Dữ liệu năm học", target: "courses" },
    { icon: "key", label: "Nhóm quyền", target: "profile" },
    { icon: "settings", label: "Thiết lập hệ thống", target: "profile" },
  ],
  PARENT: [
    { icon: "bell", label: "Thông báo và điểm danh", target: "activity" },
    { icon: "users", label: "Hồ sơ học sinh", target: "courses" },
    { icon: "bar-chart-2", label: "Kết quả học tập", target: "exams" },
    { icon: "shield", label: "Bảo mật tài khoản", target: "profile" },
  ],
};

function MoreMenu({ open, role, onClose, onNavigate }: { open: boolean; role: UserRole; onClose: () => void; onNavigate: (tab: TabName) => void }) {
  return <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}><Pressable onPress={onClose} className="flex-1 justify-end bg-black/20"><Pressable className="rounded-t-[32px] bg-canvas px-6 pb-10 pt-5"><View className="self-center h-1 w-10 rounded-full bg-slate-300" /><View className="mt-6 flex-row items-center justify-between"><View><Text className="text-xl font-extrabold text-ink">Công cụ khác</Text><Text className="mt-1 text-sm text-muted">Được sắp xếp theo vai trò của bạn</Text></View><Pressable accessibilityLabel="Đóng menu" onPress={onClose} className="size-10 items-center justify-center rounded-full bg-white"><Feather name="x" size={19} color={colors.ink} /></Pressable></View><View className="mt-6 gap-3">{menuByRole[role].map((item, index) => <Pressable key={item.label} onPress={() => onNavigate(item.target)} className="flex-row items-center gap-4 rounded-3xl bg-white p-4 shadow-sm"><View className={`size-10 items-center justify-center rounded-2xl ${["bg-brand-50", "bg-orange-50", "bg-emerald-50", "bg-yellow-50"][index % 4]}`}><Feather name={item.icon} size={18} color={colors.muted} /></View><Text className="flex-1 text-sm font-bold text-ink">{item.label}</Text><Feather name="chevron-right" size={18} color={colors.subtle} /></Pressable>)}</View></Pressable></Pressable></Modal>;
}
