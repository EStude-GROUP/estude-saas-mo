import { AssignmentsScreen } from "@/features/learning/screens/AssignmentsScreen";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SplashScreen } from "@/features/auth/screens/SplashScreen";
import { FirstLoginSetupModal } from "@/features/auth/screens/FirstLoginSetupModal";
import { LoginScreen } from "@/features/auth/screens/LoginScreen";
import { Screen } from "@/components/layout/Screen";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppButton } from "@/components/ui/AppButton";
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
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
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
/** Tab to highlight while a nested screen is open. */
const PARENT_TAB: Partial<Record<TabName, TabName>> = {
  "study-material": "study-coach",
  "knowledge-map": "study-coach",
  flashcards: "study-coach",
  "study-quiz": "study-coach",
  mastery: "study-coach",
  insights: "study-coach",
  exams: "courses",
  assignments: "courses",
  calendar: "home",
};
type NavigationIconName = IconName;

function NavigationIcon({
  name,
  size,
  color,
}: {
  name: NavigationIconName;
  size: number;
  color: string;
}) {
  return <Icon name={name} size={size} color={color} />;
}

const tabs: Array<{
  id: TabName;
  label: string;
  icon: NavigationIconName;
}> = [
  { id: "home", label: "Trang chủ", icon: "home" },
  { id: "courses", label: "Môn học", icon: "book-open" },
  { id: "study-coach", label: "Study Coach", icon: "brain-circuit" },
  { id: "plans", label: "Lộ trình", icon: "list-checks" },
  { id: "activity", label: "Hoạt động", icon: "bell" },
];
/** Bottom-tab roots: the only screens that show the tab bar. */
const ROOT_TABS = new Set<TabName>(tabs.map((tab) => tab.id));

export function AppNavigator() {
  const {
    user,
    school,
    isRestoring,
    restoreError,
    retryRestore,
    changeSchool,
  } = useAuth();
  const [activeTab, setActiveTab] = useState<TabName>("home");
  // The last bottom-tab root, where "Quay lại" returns from menu screens.
  const [returnTab, setReturnTab] = useState<TabName>("home");
  useEffect(() => {
    if (ROOT_TABS.has(activeTab)) setReturnTab(activeTab);
  }, [activeTab]);
  const closeToRoot = () => changeTab(returnTab);
  const [menuOpen, setMenuOpen] = useState(false);
  const [examMode, setExamMode] = useState(false);
  const [profilePanel, setProfilePanel] = useState<
    "profile" | "password" | "edit" | "sessions" | null
  >(null);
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
        if (activeTab === "knowledge-map") {
          setActiveTab("study-material");
          return true;
        }
        if (PARENT_TAB[activeTab] === "study-coach" && activeTab !== "study-material") {
          setActiveTab(studyMaterialId ? "study-material" : "study-coach");
          return true;
        }
        if (activeTab === "study-material") {
          setActiveTab("study-coach");
          return true;
        }
        if (!ROOT_TABS.has(activeTab)) {
          changeTab(returnTab);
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
  }, [
    examMode,
    profilePanel,
    menuOpen,
    studentRoutes.length,
    activeTab,
    studyMaterialId,
    returnTab,
  ]);

  if (isRestoring) return <SplashScreen />;
  if (restoreError)
    return (
      <Screen>
        <ScreenState
          title="Chưa kết nối được với trường"
          message={restoreError}
          onRetry={retryRestore}
        />
        <AppButton
          label="Chọn trường khác"
          variant="ghost"
          onPress={() => void changeSchool()}
        />
      </Screen>
    );
  if (!school || !user) return <LoginScreen />;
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
      <StudentAccess
        screen={profilePanel ? "profile" : (route?.screen ?? displayedTab)}
      >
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
                onClose={closeToRoot}
                onExamModeChange={setExamMode}
                onAnalysis={(attemptId) =>
                  navigateStudent({ screen: "analysis", attemptId })
                }
              />
            ) : null}
            {displayedTab === "assignments" ? (
              <AssignmentsScreen
                onBack={closeToRoot}
                onNavigate={navigateStudent}
              />
            ) : null}
            {displayedTab === "calendar" ? (
              <CalendarScreen
                onBack={closeToRoot}
                onOpenAssignment={(assignmentId) =>
                  navigateStudent({ screen: "assignment", assignmentId })
                }
                onOpenExam={(examId) =>
                  navigateStudent({ screen: "exam", examId })
                }
              />
            ) : null}
            {displayedTab === "chat" ? (
              <ChatScreen initialClassId={chatClassId} onBack={closeToRoot} />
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
                onOpen={(screen, materialId) => {
                  setStudyMaterialId(materialId);
                  setActiveTab(screen);
                }}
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
      {!examMode &&
      !profilePanel &&
      !(route && user.role === "STUDENT") &&
      ROOT_TABS.has(displayedTab) ? (
        <BottomTabBar
          activeTab={PARENT_TAB[displayedTab] ?? displayedTab}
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

const TAB_PILL_WIDTH = 60;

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
  const visibleTabs = tabs.filter(
    (tab) => !studentOnlyTabs.has(tab.id) || role === "STUDENT",
  );
  const activeIndex = visibleTabs.findIndex((tab) => tab.id === activeTab);
  const [rowWidth, setRowWidth] = useState(0);
  const tabWidth = rowWidth / Math.max(1, visibleTabs.length);
  const position = useRef(new Animated.Value(Math.max(0, activeIndex))).current;
  const presence = useRef(new Animated.Value(activeIndex >= 0 ? 1 : 0)).current;

  useEffect(() => {
    if (activeIndex >= 0)
      Animated.spring(position, {
        toValue: activeIndex,
        useNativeDriver: true,
        damping: 16,
        stiffness: 180,
        mass: 0.8,
      }).start();
    Animated.timing(presence, {
      toValue: activeIndex >= 0 ? 1 : 0,
      duration: 160,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, position, presence]);

  const indicatorX = position.interpolate({
    inputRange: [0, Math.max(1, visibleTabs.length - 1)],
    outputRange: [
      (tabWidth - TAB_PILL_WIDTH) / 2,
      (tabWidth - TAB_PILL_WIDTH) / 2 +
        tabWidth * Math.max(1, visibleTabs.length - 1),
    ],
  });

  return (
    <View
      className="absolute bottom-0 left-0 right-0 rounded-t-[28px] border-t border-line bg-white"
      style={{
        paddingBottom: Math.max(insets.bottom, 8),
        shadowColor: "#0f172a",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.05,
        shadowRadius: 14,
        elevation: 6,
      }}
    >
      <View
        className="mx-auto w-full max-w-3xl flex-row px-2 pt-2.5"
        onLayout={(event) => setRowWidth(event.nativeEvent.layout.width - 16)}
      >
        {rowWidth > 0 ? (
          <>
            {/* Brand bar on the top edge and a tinted pill, sliding together. */}
            <Animated.View
              pointerEvents="none"
              className="bg-brand-600"
              style={{
                position: "absolute",
                top: -1,
                left: 8,
                width: TAB_PILL_WIDTH,
                height: 3,
                borderBottomLeftRadius: 3,
                borderBottomRightRadius: 3,
                opacity: presence,
                transform: [{ translateX: indicatorX }, { scaleX: 0.55 }],
              }}
            />
            <Animated.View
              pointerEvents="none"
              className="bg-brand-100"
              style={{
                position: "absolute",
                top: 10,
                left: 8,
                width: TAB_PILL_WIDTH,
                height: 34,
                borderRadius: 17,
                opacity: presence,
                transform: [{ translateX: indicatorX }],
              }}
            />
          </>
        ) : null}
        {visibleTabs.map((tab) => (
          <TabButton
            key={tab.id}
            label={tab.label}
            icon={tab.icon}
            active={activeTab === tab.id}
            onPress={() => onChange(tab.id)}
          />
        ))}
      </View>
    </View>
  );
}

function TabButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: NavigationIconName;
  active: boolean;
  onPress: () => void;
}) {
  const { primary } = useSchoolTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const lift = useRef(new Animated.Value(active ? 1 : 0)).current;
  const wasActive = useRef(active);

  useEffect(() => {
    if (active && !wasActive.current) {
      // Small "pop" when a tab becomes active.
      scale.setValue(0.82);
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        damping: 9,
        stiffness: 260,
      }).start();
    }
    Animated.timing(lift, {
      toValue: active ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
    wasActive.current = active;
  }, [active, lift, scale]);

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onPressIn={() =>
        Animated.spring(scale, {
          toValue: 0.9,
          useNativeDriver: true,
          speed: 40,
          bounciness: 0,
        }).start()
      }
      onPressOut={() =>
        Animated.spring(scale, {
          toValue: 1,
          useNativeDriver: true,
          damping: 10,
          stiffness: 260,
        }).start()
      }
      className="min-w-0 flex-1 items-center pb-1"
    >
      <Animated.View
        className="h-[34px] w-[60px] items-center justify-center"
        style={{
          transform: [
            { scale },
            {
              translateY: lift.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -1],
              }),
            },
          ],
        }}
      >
        <NavigationIcon
          name={icon}
          size={22}
          color={active ? primary : colors.muted}
        />
      </Animated.View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        variant="caption"
        className={`mt-1 ${active ? "font-bold text-brand-700" : "font-medium text-muted"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

type MenuItem = { icon: NavigationIconName; label: string; target: TabName };
type MenuGroup = { title?: string; items: MenuItem[] };

const menuByRole: Record<UserRole, MenuGroup[]> = {
  STUDENT: [
    {
      title: "Học tập",
      items: [
        { icon: "file-text", label: "Bài tập của tôi", target: "assignments" },
        { icon: "calendar", label: "Lịch học tập", target: "calendar" },
        {
          icon: "list-checks",
          label: "Lộ trình giáo viên giao",
          target: "plans",
        },
        { icon: "bar-chart-2", label: "Sổ điểm học sinh", target: "grades" },
        { icon: "download", label: "Học liệu đã lưu", target: "courses" },
      ],
    },
    {
      title: "Ôn luyện",
      items: [
        {
          icon: "brain-circuit",
          label: "AI Study Coach",
          target: "study-coach",
        },
        {
          icon: "help-circle",
          label: "Quiz AI Study Coach",
          target: "study-quiz",
        },
        {
          icon: "layers",
          label: "Ôn tập bằng Flashcards",
          target: "flashcards",
        },
        { icon: "target", label: "Ôn tập bài kiểm tra", target: "review" },
      ],
    },
    {
      title: "Lớp học & tài khoản",
      items: [
        { icon: "message-circle", label: "Trao đổi lớp học", target: "chat" },
        { icon: "bell", label: "Điểm danh và thông báo", target: "activity" },
        { icon: "shield", label: "Bảo mật tài khoản", target: "profile" },
      ],
    },
  ],
  TEACHER: [
    {
      items: [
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
    },
  ],
  ADMIN: [
    {
      items: [
        {
          icon: "bell",
          label: "Thông báo tính năng tự động",
          target: "activity",
        },
        { icon: "users", label: "Người dùng và tài khoản", target: "home" },
        { icon: "calendar", label: "Dữ liệu năm học", target: "courses" },
        { icon: "key", label: "Nhóm quyền", target: "profile" },
        { icon: "settings", label: "Thiết lập hệ thống", target: "profile" },
      ],
    },
  ],
  PARENT: [
    {
      items: [
        { icon: "bell", label: "Thông báo và điểm danh", target: "activity" },
        { icon: "users", label: "Hồ sơ học sinh", target: "courses" },
        { icon: "bar-chart-2", label: "Kết quả học tập", target: "exams" },
        { icon: "shield", label: "Bảo mật tài khoản", target: "profile" },
      ],
    },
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
  const insets = useSafeAreaInsets();
  const { primary } = useSchoolTheme();
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng menu"
          onPress={onClose}
          className="absolute inset-0 bg-black/40"
        />
        <View
          className="max-h-[85%] rounded-t-[32px] bg-canvas"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <View className="mt-3 h-1 w-10 self-center rounded-full bg-slate-300" />
          <View className="mx-auto w-full max-w-3xl flex-row items-center justify-between px-5 pb-2 pt-4">
            <View className="flex-1">
              <Text variant="title" className="text-ink">
                Công cụ khác
              </Text>
              <Text variant="caption" className="mt-0.5 text-muted">
                Được sắp xếp theo vai trò của bạn
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng menu"
              onPress={onClose}
              className="size-10 items-center justify-center rounded-full border border-line bg-white active:bg-slate-50"
            >
              <Icon name="x" size={19} color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerClassName="mx-auto w-full max-w-3xl px-5 pb-4"
          >
            {menuByRole[role].map((group, groupIndex) => (
              <View key={group.title ?? groupIndex} className="mt-4">
                {group.title ? (
                  <Text
                    variant="caption"
                    className="mb-2 ml-1 font-semibold uppercase tracking-wide text-muted"
                  >
                    {group.title}
                  </Text>
                ) : null}
                <View className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
                  {group.items.map((item, index) => (
                    <Pressable
                      key={item.label}
                      accessibilityRole="button"
                      accessibilityLabel={item.label}
                      onPress={() => onNavigate(item.target)}
                      className={`flex-row items-center gap-3 px-4 py-3.5 active:bg-slate-50 ${index ? "border-t border-line" : ""}`}
                    >
                      <View className="size-9 items-center justify-center rounded-xl bg-brand-50">
                        <NavigationIcon
                          name={item.icon}
                          size={17}
                          color={primary}
                        />
                      </View>
                      <Text
                        variant="body"
                        className="flex-1 font-semibold text-ink"
                      >
                        {item.label}
                      </Text>
                      <Icon
                        name="chevron-right"
                        size={18}
                        color={colors.subtle}
                      />
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
