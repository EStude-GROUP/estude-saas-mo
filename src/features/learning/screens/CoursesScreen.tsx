import { normalizeSearchKeyword } from "@/lib/search-keyword";
import { getVietnameseSubjectName } from "@/lib/subject-localization";
import { useState } from "react";
import { AppTextField } from "@/components/ui/AppTextField";
import {
  StudentPage,
  Chips,
  DataState as StudentDataState,
} from "@/features/student/components/StudentUI";
import { Pressable, View } from "react-native";
import { CourseContentScreen } from "./CourseContentScreen";
import { Icon, type IconName } from "@/components/ui/Icon";
import { AppText as Text } from "@/components/ui/Typography";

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
  const [sort, setSort] = useState("subject");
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
      subtitle="Bài giảng, học liệu, bài thi và nội dung ôn tập theo môn."
      refreshing={state.isLoading}
      onRefresh={() => void state.reload()}
    >
      <AppTextField
        label="Tìm môn học"
        value={query}
        onChangeText={setQuery}
        icon="search"
      />
      <Chips
        label="Lớp học"
        value={classId}
        onChange={setClassId}
        items={[
          { id: "all", label: "Tất cả lớp" },
          ...classes.map((item) => ({ id: item.id, label: item.name })),
        ]}
      />
      <Chips
        label="Sắp xếp"
        value={sort}
        onChange={setSort}
        items={[
          { id: "subject", label: "Tên môn" },
          { id: "code", label: "Mã môn" },
          { id: "class", label: "Mã lớp" },
        ]}
      />
      <StudentDataState state={state}>
        {items.map((course, index) => (
          <Pressable
            key={course.id}
            accessibilityRole="button"
            onPress={() =>
              onOpenCourse
                ? onOpenCourse(course.classId, course.subjectId)
                : setSelected(course)
            }
          >
            <StudentCourseCard course={course} index={index} />
          </Pressable>
        ))}
        {!items.length ? (
          <Text variant="label" className="font-normal text-muted">Chưa có môn học phù hợp.</Text>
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
  return (
    <AppCard className="overflow-hidden p-4">
      <View className={`absolute bottom-0 left-0 top-0 w-1 ${accent(index)}`} />
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1">
          <Text variant="caption" className="font-bold uppercase tracking-wider text-subtle">
            {course.subject.code}
          </Text>
          <Text variant="heading" className="mt-1.5 font-extrabold text-ink">
            {getVietnameseSubjectName(course.subject)}
          </Text>
          <Text variant="label" className="font-normal mt-1.5 text-muted">
            {course.schoolClass.name} · {course.teacher.fullName}
          </Text>
        </View>
        <Icon name="chevron-right" size={20} color={colors.subtle} />
      </View>
      <DashedDivider />
      <View className="mt-2 flex-row items-center gap-2">
        <View className="size-2 rounded-full bg-emerald-400" />
        <Text variant="label" className="font-semibold text-muted">
          Đang mở học liệu
        </Text>
      </View>
    </AppCard>
  );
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
