import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { learningApi } from "@/features/learning/api/learning-api";
import { CourseContentScreen } from "@/features/learning/screens/CourseContentScreen";
import { ExamCard } from "@/features/learning/screens/ExamsScreen";
import { normalizeSearchKeyword } from "@/lib/search-keyword";
import { studentApi } from "@/features/student/api/student-api";
import {
  StudentPage,
  Chips,
  DataState,
  ErrorNotice,
  LabelValue,
  dateLabel,
} from "@/features/student/components/StudentUI";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { openDocument, downloadDocument } from "@/lib/files";
import type { StudentNavigate } from "@/navigation/student-routes";

export function CourseDetailScreen({
  classId,
  subjectId,
  materialId,
  onBack,
  onNavigate,
  onChat,
}: {
  classId: string;
  subjectId: string;
  materialId?: string;
  onBack: () => void;
  onNavigate: StudentNavigate;
  onChat: (classId: string) => void;
}) {
  const { accessToken } = useAuth();
  const [tab, setTab] = useState("overview");
  const [examQuery, setExamQuery] = useState("");
  const [examFilter, setExamFilter] = useState("all");
  const action = useAsyncAction();
  const state = useAsyncData(async () => {
    if (!accessToken) throw new Error("Vui lòng đăng nhập lại.");
    const course = await learningApi.getStudentCourse(
      accessToken,
      classId,
      subjectId,
    );
    const exams = (await learningApi.getExams(accessToken)).filter(
      (item) => item.classId === classId && item.subjectId === subjectId,
    );
    return { course, exams };
  }, [accessToken, classId, subjectId]);
  const materials =
    state.data?.course.topics.flatMap((topic) =>
      topic.materials
        .filter((item) => item.status === "READY")
        .map((material) => ({ topic, material })),
    ) ?? [];
  const exams = (state.data?.exams ?? []).filter((exam) =>
    normalizeSearchKeyword(exam.title).includes(normalizeSearchKeyword(examQuery)) &&
    (examFilter === "all" || exam.studentStatus === examFilter),
  );
  useEffect(() => {
    if (materialId) setTab("materials");
  }, [materialId]);
  async function open(
    id: string,
    name: string,
    mimeType: string,
    download = false,
  ) {
    if (!accessToken) return;
    await action.run(async () => {
      const result = await studentApi.materialUrl(accessToken, id, download);
      if (download) await downloadDocument(result.url, name, mimeType);
      else await openDocument(result.url);
    });
  }
  return (
    <StudentPage
      title={
        state.data?.course.subject.vietnameseName ||
        state.data?.course.subject.name ||
        "Môn học"
      }
      subtitle={
        state.data
          ? `${state.data.course.schoolClass.name} · ${state.data.course.teacher.fullName}`
          : undefined
      }
      onBack={onBack}
      onRefresh={() => void state.reload()}
      refreshing={state.isLoading}
    >
      <DataState state={state}>
        <Chips
          label="Nội dung môn học"
          value={tab}
          onChange={setTab}
          items={[
            { id: "overview", label: "Tổng quan" },
            { id: "lessons", label: "Bài học & tiến độ" },
            { id: "materials", label: `Học liệu (${materials.length})` },
            { id: "exams", label: `Bài thi (${state.data?.exams.length ?? 0})` },
            { id: "review", label: "Phân tích & ôn tập" },
          ]}
        />
        <ErrorNotice message={action.error} />
        {tab === "lessons" && state.data && accessToken ? (
          <CourseContentScreen
            embedded
            onNavigate={onNavigate}
            course={state.data.course}
            accessToken={accessToken}
            onBack={onBack}
          />
        ) : null}
        {tab === "overview" && state.data ? (
          <AppCard className="p-5">
            <Text variant="heading" className="font-extrabold text-ink">
              Thông tin môn học
            </Text>
            <Text variant="label" className="font-normal mt-3 text-muted">
              {state.data.course.subject.description ||
                "Học liệu và bài kiểm tra được giáo viên cập nhật tại đây."}
            </Text>
            <LabelValue
              label="Giáo viên"
              value={state.data.course.teacher.fullName}
            />
            <LabelValue
              label="Năm học"
              value={state.data.course.academicYear?.name ?? "Chưa có"}
            />
            <LabelValue
              label="Ngày tham gia"
              value={dateLabel(state.data.course.enrollment.joinedAt)}
            />
            <LabelValue
              label="Học sinh"
              value={String(state.data.course.studentCount)}
            />
            <LabelValue
              label="Học liệu / bài thi"
              value={`${materials.length} / ${state.data.exams.length}`}
            />
            <AppButton
              className="mt-4"
              label="Bài thi của lớp"
              onPress={() => setTab("exams")}
            />
            <AppButton
              className="mt-4"
              label="Trao đổi cùng lớp"
              onPress={() => onChat(classId)}
            />
          </AppCard>
        ) : null}
        {tab === "materials" ? (
          materials.length ? (
            materials.map(({ topic, material }) => (
              <AppCard
                key={material.id}
                className={`p-5 ${material.id === materialId ? "border border-brand-400" : ""}`}
              >
                <Text variant="caption" className="font-bold text-brand-700">
                  {topic.name}
                </Text>
                <Text variant="body" className="mt-2 font-bold text-ink">
                  {material.originalName}
                </Text>
                <Text variant="caption" className="mt-2 text-muted">
                  {Math.ceil(material.size / 1024)} KB ·{" "}
                  {dateLabel(material.createdAt)}
                </Text>
                <View className="mt-4 flex-row gap-3">
                  <AppButton
                    fullWidth={false}
                    className="flex-1"
                    label="Xem tài liệu"
                    disabled={action.busy}
                    onPress={() =>
                      void open(
                        material.id,
                        material.originalName,
                        material.mimeType,
                      )
                    }
                  />
                  <AppButton
                    fullWidth={false}
                    className="flex-1"
                    variant="secondary"
                    label="Tải / lưu"
                    disabled={action.busy}
                    onPress={() =>
                      void open(
                        material.id,
                        material.originalName,
                        material.mimeType,
                        true,
                      )
                    }
                  />
                </View>
              </AppCard>
            ))
          ) : (
            <Text variant="label" className="font-normal text-muted">
              Chưa có học liệu được công bố.
            </Text>
          )
        ) : null}
        {tab === "exams" ? (
          <>
            <AppTextField label="Tìm bài thi" value={examQuery} onChangeText={setExamQuery} icon="search" />
            <Chips label="Trạng thái bài thi" value={examFilter} onChange={setExamFilter} items={[
              { id: "all", label: "Tất cả" },
              { id: "AVAILABLE", label: "Có thể làm" },
              { id: "IN_PROGRESS", label: "Đang làm" },
              { id: "SUBMITTED", label: "Đã nộp" },
              { id: "UPCOMING", label: "Sắp mở" },
              { id: "ENDED", label: "Kết thúc" },
            ]} />
            {exams.map((exam, index) => <ExamCard key={exam.id} exam={exam} index={index} teacher={false} onPress={() => onNavigate({ screen: "exam", examId: exam.id })} />)}
            {!exams.length ? <Text variant="label" className="font-normal text-muted">Chưa có bài thi phù hợp trong lớp này.</Text> : null}
          </>
        ) : null}
        {tab === "review"
          ? state.data?.exams
              .filter(
                (exam) =>
                  tab !== "review" ||
                  exam.currentAttempt?.status === "SUBMITTED",
              )
              .map((exam) => (
                <Pressable
                  key={exam.id}
                  accessibilityRole="button"
                  onPress={() =>
                    tab === "review" && exam.currentAttempt
                      ? onNavigate({
                          screen: "analysis",
                          attemptId: exam.currentAttempt.id,
                        })
                      : onNavigate({ screen: "exam", examId: exam.id })
                  }
                >
                  <AppCard className="p-5">
                    <Text variant="body" className="font-bold text-ink">
                      {exam.title}
                    </Text>
                    <Text variant="label" className="font-normal mt-2 text-muted">
                      {exam.settings.durationMinutes} phút · {exam.totalPoints}{" "}
                      điểm
                    </Text>
                    <Text variant="label" className="mt-3 font-bold text-brand-700">
                      {tab === "review"
                        ? "Xem phân tích và ôn tập →"
                        : "Mở bài thi →"}
                    </Text>
                  </AppCard>
                </Pressable>
              ))
          : null}
        {tab === "review" &&
        !state.data?.exams.some(
          (exam) =>
            tab !== "review" || exam.currentAttempt?.status === "SUBMITTED",
        ) ? (
          <Text variant="label" className="font-normal text-muted">Chưa có bài thi phù hợp.</Text>
        ) : null}
      </DataState>
    </StudentPage>
  );
}
