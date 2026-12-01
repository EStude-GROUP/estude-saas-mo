import { openDocument } from "@/lib/files";
import type { StudentNavigate } from "@/navigation/student-routes";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { Screen } from "@/components/layout/Screen";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppCard } from "@/components/ui/AppCard";
import { ScreenState } from "@/components/ui/ScreenState";
import { useAsyncData } from "@/hooks/useAsyncData";
import { learningApi } from "@/features/learning/api/learning-api";
import type { LessonResource, StudentCourse } from "@/types/learning";

const statusLabel = (value?: string) =>
  value === "COMPLETED" || value === "EXCUSED"
    ? "Đã hoàn thành"
    : value === "IN_PROGRESS"
      ? "Đang thực hiện"
      : "Chưa bắt đầu";

export function CourseContentScreen({
  course,
  accessToken,
  onBack,
  embedded = false,
  onNavigate,
}: {
  course: StudentCourse;
  accessToken: string;
  onBack: () => void;
  embedded?: boolean;
  onNavigate: StudentNavigate;
}) {
  const state = useAsyncData(
    () =>
      learningApi.getStudentCourse(
        accessToken,
        course.classId,
        course.subjectId,
      ),
    [accessToken, course.classId, course.subjectId],
  );
  const progress = useAsyncData(
    () =>
      learningApi.getStudentCourseProgress(
        accessToken,
        course.classId,
        course.subjectId,
      ),
    [accessToken, course.classId, course.subjectId],
  );
  const [topicId, setTopicId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  async function open(resource: LessonResource) {
    setBusy(resource.id);
    setError("");
    try {
      const access =
        resource.legacy && resource.material
          ? await learningApi.getMaterialPreview(
              accessToken,
              resource.material.id,
            )
          : await learningApi.getResourceAccess(accessToken, resource.id);
      await openDocument(access.url);
      void progress.reload();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Không thể mở tài nguyên",
      );
    } finally {
      setBusy("");
    }
  }

  async function completeEmptyLesson(id: string) {
    setBusy(id);
    setError("");
    try {
      await learningApi.completeEmptyLesson(accessToken, id);
      await progress.reload();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Không thể đánh dấu hoàn thành",
      );
    } finally {
      setBusy("");
    }
  }

  const Container = embedded ? View : Screen;
  return (
    <Container
      {...(embedded ? {} : { scrollable: true })}
      className={embedded ? "gap-3" : "pb-32 pt-4"}
    >
      {!embedded ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={onBack}
            className="mb-3 px-2 py-2"
          >
            <Text variant="label" className="font-bold text-brand-600">← Môn học</Text>
          </Pressable>
          <AppHeader
            eyebrow={course.schoolClass.name}
            title={course.subject.vietnameseName || course.subject.name}
          />
        </>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          void state.reload();
          void progress.reload();
        }}
        className="mt-3 py-2"
      >
        <Text variant="label" className="font-bold text-brand-600">
          Làm mới nội dung và tiến độ
        </Text>
      </Pressable>
      {progress.data ? (
        <AppCard className="mt-2 p-4">
          <Text variant="heading" className="font-extrabold text-ink">
            {progress.data.percent}% hoàn thành
          </Text>
          <Text variant="label" className="font-normal mt-1 text-muted">
            {progress.data.completedLessons}/{progress.data.requiredLessons} bài
            học bắt buộc
          </Text>
          <Text variant="caption" className="mt-1 text-muted">
            Mở tài nguyên chỉ xác nhận đã truy cập, không xác nhận đã hiểu bài.
          </Text>
        </AppCard>
      ) : null}
      {progress.error ? (
        <Text variant="label" className="font-normal mt-2 text-red-600">
          Tiến độ: {progress.error}
        </Text>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" variant="label" className="font-normal mt-3 text-red-600">
          {error}
        </Text>
      ) : null}
      {state.isLoading ? (
        <ScreenState loading />
      ) : state.error ? (
        <ScreenState
          title="Không thể tải nội dung"
          message={state.error}
          onRetry={() => void state.reload()}
        />
      ) : (
        <View className="mt-4 gap-3">
          {state.data?.topics.map((topic, i) => {
            const topicProgress = progress.data?.topics.find(
              (item) => item.id === topic.id,
            );
            return (
              <AppCard key={topic.id} className="p-4">
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setTopicId(topicId === topic.id ? "" : topic.id);
                    setLessonId("");
                  }}
                >
                  <Text variant="label" className="font-extrabold text-ink">
                    {i + 1}. {topic.name}
                  </Text>
                  <Text variant="caption" className="mt-1 text-muted">
                    {topicProgress
                      ? `${topicProgress.completedLessons}/${topicProgress.requiredLessons} bài · ${topicProgress.percent}%`
                      : `${topic.lessons?.length ?? 0} bài học`}
                  </Text>
                </Pressable>
                {topicId === topic.id ? (
                  <View className="mt-3 gap-3">
                    {topic.description ? (
                      <Text variant="label" className="font-normal text-muted">
                        {topic.description}
                      </Text>
                    ) : null}
                    {topic.lessons === undefined
                      ? topic.materials.map((material) => (
                          <Pressable
                            key={material.id}
                            accessibilityRole="button"
                            onPress={() => {
                              setError("");
                              void learningApi
                                .getMaterialPreview(accessToken, material.id)
                                .then((access) => openDocument(access.url))
                                .catch((cause: unknown) =>
                                  setError(
                                    cause instanceof Error
                                      ? cause.message
                                      : "Không thể mở tài liệu",
                                  ),
                                );
                            }}
                            className="rounded-lg bg-slate-50 p-3"
                          >
                            <Text variant="label" className="font-semibold text-brand-700">
                              {material.originalName}
                            </Text>
                          </Pressable>
                        ))
                      : null}
                    {topic.lessons?.map((lesson, index) => {
                      const lessonProgress = topicProgress?.lessons.find(
                        (item) => item.id === lesson.id,
                      );
                      return (
                        <View
                          key={lesson.id}
                          className="rounded-xl bg-slate-50 p-3"
                        >
                          <Pressable
                            accessibilityRole="button"
                            onPress={() =>
                              setLessonId(
                                lessonId === lesson.id ? "" : lesson.id,
                              )
                            }
                          >
                            <Text variant="label" className="font-bold text-ink">
                              Bài {index + 1}: {lesson.title}
                            </Text>
                            <Text variant="caption" className="mt-1 text-muted">
                              {statusLabel(lessonProgress?.status)}
                              {lessonProgress?.required === false
                                ? " · Tự chọn"
                                : ""}
                            </Text>
                          </Pressable>
                          {lessonId === lesson.id ? (
                            <View className="mt-3 gap-3">
                              {lesson.description ? (
                                <Text variant="label" className="font-normal text-muted">
                                  {lesson.description}
                                </Text>
                              ) : null}
                              {lesson.content ? (
                                <Text variant="label" className="font-normal text-ink">
                                  {lesson.content}
                                </Text>
                              ) : null}
                              <Pressable
                                accessibilityRole="button"
                                onPress={() =>
                                  onNavigate({
                                    screen: "assignments",
                                    lessonId: lesson.id,
                                  })
                                }
                                className="rounded-lg bg-brand-50 p-3"
                              >
                                <Text variant="label" className="font-bold text-brand-700">
                                  Bài tập của bài học →
                                </Text>
                              </Pressable>
                              {lesson.resources.map((resource) => {
                                const activity =
                                  lessonProgress?.activities.find(
                                    (item) =>
                                      item.type === "RESOURCE" &&
                                      item.id === resource.id,
                                  );
                                return (
                                  <Pressable
                                    key={resource.id}
                                    accessibilityRole="button"
                                    disabled={busy === resource.id}
                                    onPress={() => void open(resource)}
                                    className="rounded-lg bg-white p-3"
                                  >
                                    <Text variant="label" className="font-semibold text-brand-700">
                                      {resource.title}
                                    </Text>
                                    <Text variant="caption" className="mt-1 text-muted">
                                      {resource.type} ·{" "}
                                      {statusLabel(activity?.status)}
                                      {activity?.required === false
                                        ? " · Tự chọn"
                                        : ""}
                                      {busy === resource.id
                                        ? " · Đang mở..."
                                        : ""}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                              {lessonProgress?.activities
                                .filter((item) => item.type !== "RESOURCE")
                                .map((activity) => (
                                  <Pressable
                                    accessibilityRole="button"
                                    onPress={() =>
                                      onNavigate(
                                        activity.type === "ASSIGNMENT"
                                          ? {
                                              screen: "assignment",
                                              assignmentId: activity.id,
                                            }
                                          : {
                                              screen: "exam",
                                              examId: activity.id,
                                            },
                                      )
                                    }
                                    key={`${activity.type}-${activity.id}`}
                                    className="rounded-lg bg-white p-3"
                                  >
                                    <Text variant="label" className="font-semibold text-ink">
                                      {activity.title}
                                    </Text>
                                    <Text variant="caption" className="text-muted">
                                      {activity.type === "ASSIGNMENT"
                                        ? "Bài tập"
                                        : "Bài kiểm tra"}{" "}
                                      · {statusLabel(activity.status)}
                                      {activity.late ? " · Nộp trễ" : ""}
                                      {activity.required ? "" : " · Tự chọn"}
                                    </Text>
                                  </Pressable>
                                ))}
                              {lessonProgress &&
                              !lessonProgress.activities.some(
                                (item) => item.required,
                              ) &&
                              lessonProgress.status !== "COMPLETED" ? (
                                <Pressable
                                  accessibilityRole="button"
                                  disabled={busy === lesson.id}
                                  onPress={() =>
                                    void completeEmptyLesson(lesson.id)
                                  }
                                  className="rounded-lg bg-brand-600 p-3"
                                >
                                  <Text variant="label" className="text-center font-bold text-white">
                                    Đánh dấu hoàn thành bài học
                                  </Text>
                                </Pressable>
                              ) : null}
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </AppCard>
            );
          })}
          {!state.data?.topics.length ? (
            <ScreenState
              icon="book"
              title="Chưa có nội dung được công bố"
              message="Nội dung sẽ xuất hiện khi giáo viên công bố."
            />
          ) : null}
        </View>
      )}
    </Container>
  );
}
