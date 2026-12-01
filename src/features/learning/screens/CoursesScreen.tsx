import { normalizeSearchKeyword } from "@/lib/search-keyword";
import { getVietnameseSubjectName } from "@/lib/subject-localization";
import { useState } from "react";
import {
  BrandHero,
  StudentPage,
  Chips,
  DataState as StudentDataState,
} from "@/features/student/components/StudentUI";
import { Pressable, View } from "react-native";
import { CourseContentScreen } from "./CourseContentScreen";
import { Icon, type IconName } from "@/components/ui/Icon";
import {
  AppText as Text,
  AppTextInput as TextInput,
} from "@/components/ui/Typography";

import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { AppCard } from "@/components/ui/AppCard";
import { DashedDivider } from "@/components/ui/DashedDivider";
import { ScreenState } from "@/components/ui/ScreenState";
import { useAuth } from "@/features/auth/context/AuthContext";
import { learningApi } from "@/features/learning/api/learning-api";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type { StudentCourse, TeacherAssignedClass } from "@/types/learning";
import type { StudentNavigate } from "@/navigation/student-routes";

export function CoursesScreen({
  onOpenCourse,
  onNavigate,
}: {
  onNavigate: StudentNavigate;
  onOpenCourse?: (classId: string, subjectId: string) => void;
}) {
  const { user, accessToken } = useAuth();
  if (!user || !accessToken) return null;
  if (user.role === "STUDENT")
    return (
      <StudentCourses
        accessToken={accessToken}
        onOpenCourse={onOpenCourse}
        onNavigate={onNavigate}
      />
    );
  if (user.role === "TEACHER")
    return <TeacherClasses accessToken={accessToken} />;
  if (user.role === "PARENT") return <Children accessToken={accessToken} />;
  return <AdminClasses accessToken={accessToken} />;
}

const SORTS = [
  { id: "subject", label: "Tên môn" },
  { id: "code", label: "Mã môn" },
  { id: "class", label: "Lớp" },
] as const;
type SortId = (typeof SORTS)[number]["id"];

function StudentCourses({
  accessToken,
  onOpenCourse,
  onNavigate,
}: {
  onNavigate: StudentNavigate;
  accessToken: string;
  onOpenCourse?: (classId: string, subjectId: string) => void;
}) {
  const state = useAsyncData(
    () => learningApi.getStudentCourses(accessToken),
    [accessToken],
  );
  const [selected, setSelected] = useState<StudentCourse | null>(null);
  const [query, setQuery] = useState("");
  const [classId, setClassId] = useState("all");
  const [sort, setSort] = useState<SortId>("subject");
  const classes = Array.from(
    new Map(
      state.data?.map((item) => [item.classId, item.schoolClass]),
    ).values(),
  );
  const items =
    state.data
      ?.filter(
        (item) =>
          (classId === "all" || item.classId === classId) &&
          normalizeSearchKeyword(
            getVietnameseSubjectName(item.subject),
            item.subject.name,
            item.subject.code,
            item.schoolClass.code,
            item.schoolClass.name,
            item.teacher.fullName,
          ).includes(normalizeSearchKeyword(query)),
      )
      .sort((left, right) =>
        sort === "code"
          ? left.subject.code.localeCompare(right.subject.code, "vi")
          : sort === "class"
            ? left.schoolClass.code.localeCompare(right.schoolClass.code, "vi")
            : getVietnameseSubjectName(left.subject).localeCompare(
                getVietnameseSubjectName(right.subject),
                "vi",
              ),
      ) ?? [];
  if (selected)
    return (
      <CourseContentScreen
        onNavigate={onNavigate}
        course={selected}
        accessToken={accessToken}
        onBack={() => setSelected(null)}
      />
    );
  return (
    <StudentPage
      title="Môn học"
      hideHeader
      refreshing={state.isLoading}
      onRefresh={() => void state.reload()}
    >
      <BrandHero
        icon="book-open"
        title="Môn học"
        subtitle="Bài giảng, bài thi và ôn tập theo môn"
        stats={
          state.data?.length
            ? [
                { value: state.data.length, label: "môn học" },
                { value: classes.length, label: "lớp" },
              ]
            : []
        }
      />
      <View className="mt-2 h-14 flex-row items-center rounded-2xl border border-line bg-white px-4">
        <Icon name="search" size={22} color={colors.muted} />
        <TextInput
          accessibilityLabel="Tìm môn học"
          value={query}
          onChangeText={setQuery}
          placeholder="Tìm môn, mã môn hoặc giáo viên"
          placeholderTextColor={colors.subtle}
          returnKeyType="search"
          variant="lead"
          className="min-w-0 flex-1 px-3 text-ink"
        />
        {query ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xoá tìm kiếm"
            hitSlop={10}
            onPress={() => setQuery("")}
          >
            <Icon name="x" size={22} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {classes.length > 1 ? (
        <Chips
          label="Lớp học"
          value={classId}
          onChange={setClassId}
          items={[
            { id: "all", label: "Tất cả lớp" },
            ...classes.map((item) => ({ id: item.id, label: item.name })),
          ]}
        />
      ) : null}
      {state.data?.length ? (
        <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <Text variant="heading" className="text-ink">
            {query.trim() || classId !== "all"
              ? `Tìm thấy ${items.length} môn`
              : "Tất cả môn học"}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Sắp xếp"
            className="flex-row rounded-full bg-slate-100 p-1"
          >
            {SORTS.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="radio"
                accessibilityLabel={`Sắp xếp theo ${item.label.toLowerCase()}`}
                accessibilityState={{ checked: sort === item.id }}
                onPress={() => setSort(item.id)}
                hitSlop={4}
                className={`min-h-10 justify-center rounded-full px-3.5 ${sort === item.id ? "bg-white" : ""}`}
              >
                <Text
                  variant="label"
                  className={`font-bold ${sort === item.id ? "text-brand-700" : "text-muted"}`}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      <StudentDataState state={state}>
        <View className="gap-3">
          {items.map((course, index) => (
            <Pressable
              key={course.id}
              accessibilityRole="button"
              accessibilityLabel={`Mở môn ${getVietnameseSubjectName(course.subject)}, lớp ${course.schoolClass.name}`}
              onPress={() =>
                onOpenCourse
                  ? onOpenCourse(course.classId, course.subjectId)
                  : setSelected(course)
              }
              className="active:opacity-80"
            >
              <StudentCourseCard course={course} index={index} />
            </Pressable>
          ))}
        </View>
        {!items.length ? (
          <View className="items-center gap-2 rounded-3xl bg-white px-6 py-10">
            <Icon name="search" size={28} color={colors.subtle} />
            <Text variant="body" className="text-center font-semibold text-muted">
              {query
                ? `Không tìm thấy môn nào khớp “${query.trim()}”.`
                : "Chưa có môn học nào."}
            </Text>
            {query ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setQuery("")}
                className="min-h-11 justify-center px-4"
              >
                <Text variant="label" className="font-bold text-brand-600">
                  Xoá tìm kiếm
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </StudentDataState>
    </StudentPage>
  );
}

function TeacherClasses({ accessToken }: { accessToken: string }) {
  const state = useAsyncData(
    () => learningApi.getTeacherClasses(accessToken),
    [accessToken],
  );
  return (
    <CourseLayout
      title="Lớp giảng dạy"
      caption="Các lớp và môn bạn đang phụ trách"
      state={state}
      render={(items) =>
        items.map((item, index) => (
          <TeacherClassCard key={item.id} item={item} index={index} />
        ))
      }
    />
  );
}

function AdminClasses({ accessToken }: { accessToken: string }) {
  const state = useAsyncData(
    () => learningApi.getClasses(accessToken),
    [accessToken],
  );
  return (
    <CourseLayout
      title="Lớp học"
      caption="Danh sách lớp đang có trên hệ thống"
      state={state}
      render={(items) =>
        items.map((item, index) => (
          <SimpleCard
            key={item.id}
            title={item.name}
            subtitle={`${item.code} · ${item.isActive === false ? "Tạm ngưng" : "Đang hoạt động"}`}
            index={index}
          />
        ))
      }
    />
  );
}

function Children({ accessToken }: { accessToken: string }) {
  const state = useAsyncData(
    () => learningApi.getChildren(accessToken),
    [accessToken],
  );
  return (
    <CourseLayout
      title="Việc học của con"
      caption="Chọn học sinh để xem tiến độ"
      state={state}
      render={(items) =>
        items.map((item, index) => (
          <SimpleCard
            key={item.id}
            title={item.fullName}
            subtitle={`${item.assignedClass?.name ?? "Chưa xếp lớp"} · @${item.accountName}`}
            index={index}
          />
        ))
      }
    />
  );
}

interface DataState<T> {
  data: T[] | null;
  error: string | null;
  isLoading: boolean;
  reload: () => Promise<void>;
}
function CourseLayout<T>({
  title,
  caption,
  state,
  render,
}: {
  title: string;
  caption: string;
  state: DataState<T>;
  render: (items: T[]) => React.ReactNode;
}) {
  return (
    <Screen scrollable className="pb-32 pt-4">
      <AppHeader eyebrow={caption} title={title} />
      <View className="mt-6">
        {state.isLoading ? (
          <ScreenState loading />
        ) : state.error ? (
          <ScreenState
            icon="wifi-off"
            title="Không thể tải danh sách"
            message={state.error}
            onRetry={() => void state.reload()}
          />
        ) : state.data?.length ? (
          <View className="gap-3">{render(state.data)}</View>
        ) : (
          <ScreenState
            icon="book"
            title="Chưa có nội dung"
            message="Danh sách sẽ được cập nhật khi có dữ liệu từ hệ thống."
          />
        )}
      </View>
    </Screen>
  );
}

function StudentCourseCard({
  course,
  index,
}: {
  course: StudentCourse;
  index: number;
}) {
  const name = getVietnameseSubjectName(course.subject);
  const tone = tones[index % tones.length];
  return (
    <AppCard className="flex-row items-center gap-4 p-5">
      <View
        className={`size-16 items-center justify-center rounded-2xl ${tone.tile}`}
      >
        <Text variant="title" className={tone.text}>
          {initials(name)}
        </Text>
      </View>
      <View className="min-w-0 flex-1 gap-2">
        <Text
          variant="heading"
          numberOfLines={2}
          className="text-xl font-extrabold text-ink"
        >
          {name}
        </Text>
        <View className="flex-row flex-wrap items-center gap-1.5">
          <Badge label={course.subject.code} />
          <Badge label={course.schoolClass.name} />
          {course.isActive === false ? (
            <Badge label="Tạm ngưng" warning />
          ) : null}
        </View>
        <View className="flex-row items-center gap-1.5">
          <Icon name="user" size={18} color={colors.muted} />
          <Text
            variant="body"
            numberOfLines={1}
            className="min-w-0 flex-1 text-muted"
          >
            {course.teacher.fullName}
          </Text>
        </View>
      </View>
      <Icon name="chevron-right" size={24} color={colors.subtle} />
    </AppCard>
  );
}


function Badge({ label, warning }: { label: string; warning?: boolean }) {
  return (
    <View
      className={`rounded-lg px-2.5 py-1 ${warning ? "bg-amber-50" : "bg-slate-100"}`}
    >
      <Text
        variant="label"
        className={`font-bold ${warning ? "text-amber-700" : "text-slate-600"}`}
      >
        {label}
      </Text>
    </View>
  );
}

const tones = [
  { tile: "bg-brand-500", text: "text-white" },
  { tile: "bg-orange-500", text: "text-white" },
  { tile: "bg-emerald-500", text: "text-white" },
  { tile: "bg-violet-500", text: "text-white" },
];

// "Lịch sử" -> "LS", "Toán" -> "TO": a readable tile when there is no icon.
function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1
      ? words.slice(0, 2).map((word) => word[0])
      : Array.from(words[0] ?? "?").slice(0, 2);
  return letters.join("").toLocaleUpperCase("vi");
}

function TeacherClassCard({
  item,
  index,
}: {
  item: TeacherAssignedClass;
  index: number;
}) {
  return (
    <AppCard className="overflow-hidden p-4">
      <View className={`absolute bottom-0 left-0 top-0 w-1 ${accent(index)}`} />
      <Text variant="caption" className="font-bold uppercase tracking-wider text-subtle">
        {item.code}
      </Text>
      <Text variant="heading" className="mt-1.5 font-extrabold text-ink">
        {item.name}
      </Text>
      <View className="mt-3 flex-row flex-wrap gap-x-5 gap-y-2">
        <Info icon="users" label={`${item.studentCount} học sinh`} />
        <Info
          icon="book-open"
          label={`${item.subjects.length} môn phụ trách`}
        />
      </View>
      <DashedDivider />
      <View className="mt-2 flex-row flex-wrap gap-2">
        {item.subjects.slice(0, 3).map((subject) => (
          <Text
            key={subject.id}
            variant="label" className="rounded-full bg-slate-50 px-3 py-1.5 font-semibold text-muted"
          >
            {subject.code}
          </Text>
        ))}
      </View>
    </AppCard>
  );
}

function SimpleCard({
  title,
  subtitle,
  index,
}: {
  title: string;
  subtitle: string;
  index: number;
}) {
  return (
    <AppCard className="flex-row items-center gap-3 overflow-hidden p-4">
      <View className={`h-12 w-1 rounded-full ${accent(index)}`} />
      <View className="flex-1">
        <Text variant="body" className="font-bold text-ink">{title}</Text>
        <Text variant="label" className="font-normal mt-1 text-muted">{subtitle}</Text>
      </View>
      <Icon name="chevron-right" size={20} color={colors.subtle} />
    </AppCard>
  );
}
function Info({
  icon,
  label,
}: {
  icon: IconName;
  label: string;
}) {
  return (
    <View className="flex-row items-center gap-2">
      <Icon name={icon} size={16} color={colors.muted} />
      <Text variant="label" className="font-normal text-muted">{label}</Text>
    </View>
  );
}
function accent(index: number) {
  return ["bg-brand-400", "bg-orange-400", "bg-emerald-400", "bg-yellow-400"][
    index % 4
  ];
}
