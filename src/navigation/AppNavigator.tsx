import { AssignmentsScreen } from "@/features/learning/screens/AssignmentsScreen";
import { useEffect, useState } from "react";
import {
  BackHandler,
  LayoutAnimation,
  Modal,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { BrainCircuit, ListChecks } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SplashScreen } from "@/features/auth/screens/SplashScreen";
import { FirstLoginSetupModal } from "@/features/auth/screens/FirstLoginSetupModal";
import { LoginScreen } from "@/features/auth/screens/LoginScreen";
import { useAuth } from "@/features/auth/context/AuthContext";
import { HomeScreen } from "@/features/home/screens/HomeScreen";
import { ChatScreen } from "@/features/learning/screens/ChatScreen";
import { CalendarScreen } from "@/features/learning/screens/CalendarScreen";
import { CoursesScreen } from "@/features/learning/screens/CoursesScreen";
import { ExamsScreen } from "@/features/learning/screens/ExamsScreen";
import { EditProfileScreen } from "@/features/profile/screens/EditProfileScreen";
import { ChangePasswordScreen } from "@/features/profile/screens/ChangePasswordScreen";
import { ProfileScreen } from "@/features/profile/screens/ProfileScreen";
import { LoginSessionsScreen } from "@/features/profile/screens/LoginSessionsScreen";
import { LearningPlansScreen } from "@/features/student/screens/LearningPlansScreen";
import { ActivityScreen } from "@/features/engagement/screens/ActivityScreen";
import { StudyReviewReminder } from "@/features/engagement/components/StudyReviewReminder";
import { FlashcardsScreen } from "@/features/study-coach/screens/FlashcardsScreen";
import { StudyCoachQuizScreen } from "@/features/study-coach/screens/StudyCoachQuizScreen";
import { StudyCoachHomeScreen } from "@/features/study-coach/screens/StudyCoachHomeScreen";
import { StudyCoachMasteryScreen } from "@/features/study-coach/screens/StudyCoachMasteryScreen";
import { StudyCoachInsightsScreen } from "@/features/study-coach/screens/StudyCoachInsightsScreen";
import { StudyCoachMaterialDetailScreen } from "@/features/study-coach/screens/StudyCoachMaterialDetailScreen";
import { StudyCoachKnowledgeMapScreen } from "@/features/study-coach/screens/StudyCoachKnowledgeMapScreen";
import { colors } from "@/theme/colors";
import { AppText as Text } from "@/components/ui/Typography";
import { StudentAccess } from "@/features/student/components/StudentAccess";
import { StudentWorkspace } from "./StudentWorkspace";
import type { StudentNavigate, StudentRoute } from "./student-routes";
import type { UserRole } from "@/types/auth";

type TabName =
  | "assignments"
  | "calendar"
  | "grades"
  | "plans"
  | "review"
  | "home"
  | "courses"
  | "exams"
  | "chat"
  | "activity"
  | "study-coach"
  | "study-material"
  | "knowledge-map"
  | "flashcards"
  | "study-quiz"
  | "mastery"
  | "insights"
  | "profile";
const studentOnlyTabs = new Set<TabName>([
  "calendar",
  "grades",
  "plans",
  "review",
  "study-coach",
  "study-material",
  "knowledge-map",
  "flashcards",
  "study-quiz",
  "mastery",
  "insights",
]);
type NavigationIconName = keyof typeof Feather.glyphMap | "brain-circuit" | "list-checks";

function NavigationIcon({ name, size, color }: { name: NavigationIconName; size: number; color: string }) {
  if (name === "brain-circuit") return <BrainCircuit size={size} color={color} strokeWidth={2} />;
  if (name === "list-checks") return <ListChecks size={size} color={color} strokeWidth={2} />;
  return <Feather name={name} size={size} color={color} />;
}

const tabs: Array<{
  id: TabName;
  label: string;
  icon: NavigationIconName;
}> = [
  { id: "home", label: "Trang chủ", icon: "home" },
  { id: "courses", label: "Lớp học", icon: "book-open" },
  { id: "study-coach", label: "Study Coach", icon: "brain-circuit" },
  { id: "plans", label: "Lộ trình", icon: "list-checks" },
  { id: "activity", label: "Hoạt động", icon: "bell" },
];

export function AppNavigator() {
  const { user, isRestoring } = useAuth();
  const [activeTab, setActiveTab] = useState<TabName>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [examMode, setExamMode] = useState(false);
  const [profilePanel, setProfilePanel] = useState<"profile" | "password" | "edit" | "sessions" | null>(
    null,
  );
  const [studentRoutes, setStudentRoutes] = useState<StudentRoute[]>([]);
  const [chatClassId, setChatClassId] = useState<string | undefined>();
  const route = studentRoutes[studentRoutes.length - 1];
  const goBack = () => setStudentRoutes((current) => current.slice(0, -1));
  const navigateStudent: StudentNavigate = (next) => {
    if (next.screen === "profile") {
      setProfilePanel("profile");
      return;
    }
    setProfilePanel(null);
    if (
      [
        "home",
        "activity",
        "courses",
        "exams",
        "calendar",
        "study-coach",
        "plans",
        "assignments",
      ].includes(next.screen) &&
      !(next.screen === "assignments" && next.lessonId)
    ) {
      setStudentRoutes([]);
      setActiveTab(next.screen as TabName);
    } else setStudentRoutes((current) => [...current, next]);
  };
  const changeTab = (tab: TabName) => {
    if (tab === "profile") {
      setProfilePanel("profile");
      return;
    }
    setProfilePanel(null);
    setStudentRoutes([]);
    setStudyMaterialId(null);
    setActiveTab(tab);
  };
  const [studyMaterialId, setStudyMaterialId] = useState<string | null>(null);

  useEffect(() => {
    setStudentRoutes([]);
    setChatClassId(undefined);
    setActiveTab("home");
    setMenuOpen(false);
    setExamMode(false);
    setProfilePanel(null);
    setStudyMaterialId(null);
  }, [user?.id, user?.role]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (examMode) return false;
        if (profilePanel) {
          setProfilePanel(profilePanel === "profile" ? null : "profile");
          return true;
        }
        if (menuOpen) {
          setMenuOpen(false);
          return true;
        }
        if (studentRoutes.length) {
          goBack();
          return true;
        }
        if (activeTab !== "home") {
          changeTab("home");
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [examMode, profilePanel, menuOpen, studentRoutes.length, activeTab]);

  if (isRestoring) return <SplashScreen />;
  if (!user) return <LoginScreen />;
  if (user.requiresFirstLoginSetup) return <FirstLoginSetupModal />;

  const openMenu = () => setMenuOpen(true);
  const displayedTab =
    user.role !== "STUDENT" && studentOnlyTabs.has(activeTab)
      ? "home"
      : activeTab;
  return (
    <View className="flex-1 bg-canvas">
      <StudyReviewReminder
        key={user.id}
        blocked={
          examMode ||
          menuOpen ||
          Boolean(profilePanel) ||
          [
            "exam",
            "attempt",
            "practice",
            "plan-practice",
            "study-quiz",
          ].includes(route?.screen ?? displayedTab)
        }
        onNavigate={navigateStudent}
      />
      <StudentAccess screen={profilePanel ? "profile" : route?.screen ?? displayedTab}>
        {profilePanel === "profile" ? (
          <ProfileScreen
            onBack={() => setProfilePanel(null)}
            onOpenMenu={openMenu}
            onChangePassword={() => setProfilePanel("password")}
            onEditProfile={() => setProfilePanel("edit")}
            onOpenSessions={() => setProfilePanel("sessions")}
          />
        ) : profilePanel === "edit" ? (
          <EditProfileScreen onBack={() => setProfilePanel("profile")} />
        ) : profilePanel === "password" ? (
          <ChangePasswordScreen onBack={() => setProfilePanel("profile")} />
        ) : profilePanel === "sessions" ? (
          <LoginSessionsScreen onBack={() => setProfilePanel("profile")} />
        ) : route && user.role === "STUDENT" ? (
          <StudentWorkspace
            key={JSON.stringify(route)}
            route={route}
            onBack={goBack}
            onNavigate={navigateStudent}
            onChat={(classId) => {
              setChatClassId(classId);
              changeTab("chat");
            }}
            onExamModeChange={setExamMode}
          />
        ) : (
          <>
            {displayedTab === "home" ? (
              <HomeScreen
                onOpenMenu={openMenu}
                onOpenNotifications={() => setActiveTab("activity")}
                onOpenExams={() => changeTab("courses")}
                onOpenCalendar={() => changeTab("calendar")}
                onOpenProfile={() => setProfilePanel("profile")}
                onStudentNavigate={navigateStudent}
              />
            ) : null}
            {displayedTab === "courses" ? (
              <CoursesScreen
                onNavigate={navigateStudent}
                onOpenCourse={(classId, subjectId) =>
                  navigateStudent({ screen: "course", classId, subjectId })
                }
              />
            ) : null}
            {displayedTab === "exams" ? (
              <ExamsScreen
                onExamModeChange={setExamMode}
                onAnalysis={(attemptId) =>
                  navigateStudent({ screen: "analysis", attemptId })
                }
              />
            ) : null}
            {displayedTab === "assignments" ? (
              <AssignmentsScreen onNavigate={navigateStudent} />
            ) : null}
            {displayedTab === "calendar" ? (
              <CalendarScreen
                onOpenAssignment={(assignmentId) =>
                  navigateStudent({ screen: "assignment", assignmentId })
                }
                onOpenExam={(examId) =>
                  navigateStudent({ screen: "exam", examId })
                }
              />
            ) : null}
            {displayedTab === "chat" ? (
              <ChatScreen initialClassId={chatClassId} />
            ) : null}
            {displayedTab === "activity" ? (
              <ActivityScreen onNavigate={navigateStudent} />
            ) : null}
            {displayedTab === "study-coach" ? (
              <StudyCoachHomeScreen
                onNavigate={navigateStudent}
                onExamReview={() => navigateStudent({ screen: "review" })}
                onFlashcards={() => {
                  setStudyMaterialId(null);
                  setActiveTab("flashcards");
                }}
                onQuiz={() => {
                  setStudyMaterialId(null);
                  setActiveTab("study-quiz");
                }}
                onMastery={() => {
                  setStudyMaterialId(null);
                  setActiveTab("mastery");
                }}
                onInsights={() => {
                  setStudyMaterialId(null);
                  setActiveTab("insights");
                }}
                onMaterial={(id) =>
                  navigateStudent({ screen: "study-material", materialId: id })
                }
              />
            ) : null}
            {displayedTab === "plans" ? (
              <LearningPlansScreen onNavigate={navigateStudent} />
            ) : null}
            {displayedTab === "study-material" && studyMaterialId ? (
              <StudyCoachMaterialDetailScreen
                materialId={studyMaterialId}
                onBack={() => setActiveTab("study-coach")}
                onMap={() => setActiveTab("knowledge-map")}
                onFlashcards={() => setActiveTab("flashcards")}
                onQuiz={() => setActiveTab("study-quiz")}
                onMastery={() => setActiveTab("mastery")}
                onInsights={() => setActiveTab("insights")}
              />
            ) : null}
            {displayedTab === "knowledge-map" && studyMaterialId ? (
              <StudyCoachKnowledgeMapScreen
                materialId={studyMaterialId}
                onBack={() => setActiveTab("study-material")}
              />
            ) : null}
            {displayedTab === "flashcards" ? (
              <FlashcardsScreen
                documentId={studyMaterialId ?? undefined}
                onBack={() =>
                  setActiveTab(
                    studyMaterialId ? "study-material" : "study-coach",
                  )
                }
              />
            ) : null}
            {displayedTab === "study-quiz" ? (
              <StudyCoachQuizScreen
                documentId={studyMaterialId ?? undefined}
                onBack={() =>
                  setActiveTab(
                    studyMaterialId ? "study-material" : "study-coach",
                  )
                }
              />
            ) : null}
            {displayedTab === "mastery" ? (
              <StudyCoachMasteryScreen
                documentId={studyMaterialId ?? undefined}
                onBack={() =>
                  setActiveTab(
                    studyMaterialId ? "study-material" : "study-coach",
                  )
                }
                onQuiz={() => setActiveTab("study-quiz")}
              />
            ) : null}
            {displayedTab === "insights" ? (
              <StudyCoachInsightsScreen
                onNavigate={navigateStudent}
                initialDocumentId={studyMaterialId ?? undefined}
                onBack={() =>
                  setActiveTab(
                    studyMaterialId ? "study-material" : "study-coach",
                  )
                }
                onFlashcards={() => setActiveTab("flashcards")}
                onQuiz={() => setActiveTab("study-quiz")}
                onMastery={() => setActiveTab("mastery")}
              />
            ) : null}
          </>
        )}
      </StudentAccess>
      {!examMode && !profilePanel ? (
        <BottomTabBar
          activeTab={displayedTab}
          role={user.role}
          onChange={changeTab}
        />
      ) : null}
      <MoreMenu
        open={menuOpen}
        role={user.role}
        onClose={() => setMenuOpen(false)}
        onNavigate={(tab) => {
          setMenuOpen(false);
          if (tab === "grades" || tab === "plans" || tab === "review")
            navigateStudent({ screen: tab });
          else changeTab(tab);
        }}
      />
    </View>
  );
}

function BottomTabBar({
  activeTab,
  role,
  onChange,
}: {
  activeTab: TabName;
  role: UserRole;
  onChange: (tab: TabName) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="absolute bottom-0 left-0 right-0 px-2"
      pointerEvents="box-none"
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
    >
      <View className="flex-row justify-between gap-1 rounded-[28px] bg-white px-2 py-2 shadow-lg">
        {tabs
          .filter((tab) => !studentOnlyTabs.has(tab.id) || role === "STUDENT")
          .map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: active }}
                onPress={() => {
                  LayoutAnimation.configureNext({
                    duration: 160,
                    update: { type: LayoutAnimation.Types.easeInEaseOut },
                    create: {
                      type: LayoutAnimation.Types.easeInEaseOut,
                      property: LayoutAnimation.Properties.opacity,
                    },
                    delete: {
                      type: LayoutAnimation.Types.easeInEaseOut,
                      property: LayoutAnimation.Properties.opacity,
                    },
                  });
                  onChange(tab.id);
                }}
                style={active ? { flex: 1, minWidth: 0, maxWidth: 144 } : { width: 36 }}
                className={`h-12 flex-row items-center justify-center rounded-full ${active ? "bg-brand-600 px-2" : ""}`}
              >
                <NavigationIcon
                  name={tab.icon}
                  size={20}
                  color={active ? colors.white : colors.subtle}
                />
                {active ? (
                  <Text numberOfLines={1} className="ml-1.5 shrink text-xs font-bold text-white">
                    {tab.label}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
      </View>
    </View>
  );
}

const menuByRole: Record<
  UserRole,
  Array<{ icon: NavigationIconName; label: string; target: TabName }>
> = {
  STUDENT: [
    { icon: "file-text", label: "Bài tập của tôi", target: "assignments" },
    { icon: "calendar", label: "Lịch học tập", target: "calendar" },
    { icon: "brain-circuit", label: "AI Study Coach", target: "study-coach" },
    { icon: "help-circle", label: "Quiz AI Study Coach", target: "study-quiz" },
    { icon: "layers", label: "Ôn tập bằng Flashcards", target: "flashcards" },
    { icon: "message-circle", label: "Trao đổi lớp học", target: "chat" },
    { icon: "bell", label: "Điểm danh và thông báo", target: "activity" },
    { icon: "bar-chart-2", label: "Sổ điểm học sinh", target: "grades" },
    { icon: "list-checks", label: "Lộ trình giáo viên giao", target: "plans" },
    { icon: "target", label: "Ôn tập bài kiểm tra", target: "review" },
    { icon: "download", label: "Học liệu đã lưu", target: "courses" },
    { icon: "shield", label: "Bảo mật tài khoản", target: "profile" },
  ],
  TEACHER: [
    { icon: "message-circle", label: "Trao đổi lớp học", target: "chat" },
    {
      icon: "check-circle",
      label: "Điểm danh và gửi thông báo",
      target: "activity",
    },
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

function MoreMenu({
  open,
  role,
  onClose,
  onNavigate,
}: {
  open: boolean;
  role: UserRole;
  onClose: () => void;
  onNavigate: (tab: TabName) => void;
}) {
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable onPress={onClose} className="flex-1 justify-end bg-black/20">
        <Pressable className="rounded-t-[32px] bg-canvas px-6 pb-10 pt-5">
          <View className="self-center h-1 w-10 rounded-full bg-slate-300" />
          <View className="mt-6 flex-row items-center justify-between">
            <View>
              <Text className="text-xl font-extrabold text-ink">
                Công cụ khác
              </Text>
              <Text className="mt-1 text-sm text-muted">
                Được sắp xếp theo vai trò của bạn
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng menu"
              onPress={onClose}
              className="size-10 items-center justify-center rounded-full bg-white"
            >
              <Feather name="x" size={19} color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView
            style={{ maxHeight: 440 }}
            contentContainerClassName="mt-6 gap-3 pb-8"
            showsVerticalScrollIndicator={false}
          >
            {menuByRole[role].map((item, index) => (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={() => onNavigate(item.target)}
                className="flex-row items-center gap-4 rounded-3xl bg-white p-4 shadow-sm"
              >
                <View
                  className={`size-10 items-center justify-center rounded-2xl ${["bg-brand-50", "bg-orange-50", "bg-emerald-50", "bg-yellow-50"][index % 4]}`}
                >
                  <NavigationIcon name={item.icon} size={18} color={colors.muted} />
                </View>
                <Text className="flex-1 text-sm font-bold text-ink">
                  {item.label}
                </Text>
                <Feather name="chevron-right" size={18} color={colors.subtle} />
              </Pressable>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
