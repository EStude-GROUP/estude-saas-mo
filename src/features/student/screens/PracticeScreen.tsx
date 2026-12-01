import { Alert } from "@/lib/alert";
import { useEffect, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studentApi } from "@/features/student/api/student-api";
import {
  StudentPage,
  Chips,
  DataState,
  ErrorNotice,
  dateLabel,
} from "@/features/student/components/StudentUI";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import type { StudentNavigate } from "@/navigation/student-routes";
import type {
  StudyPracticeQuestion,
  StudyPracticeSet,
} from "@/types/assessment";

import {
  choosePracticeOption,
  practiceRemainingSeconds,
} from "@/features/student/student-view";
import { MaterialStudyPanel } from "./LearningPlansScreen";
import { FeedbackForm } from "./StudyAnalysisScreen";
export function PracticeScreen({
  practiceSetId,
  attemptId,
  planId,
  onBack,
  onNavigate,
}: {
  practiceSetId: string;
  attemptId: string;
  planId?: string;
  onBack: () => void;
  onNavigate: StudentNavigate;
}) {
  const { accessToken } = useAuth();
  const state = useAsyncData(async () => {
    const [practice, plan] = await Promise.all([
      studentApi.practice(accessToken!, practiceSetId),
      planId ? studentApi.plan(accessToken!, planId) : Promise.resolve(null),
    ]);
    return { practice, plan };
  }, [accessToken, practiceSetId, planId]);
  const [practice, setPractice] = useState<StudyPracticeSet | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [hints, setHints] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [retryType, setRetryType] = useState<
    "WRONG_QUESTIONS" | "SOURCE_REGION"
  >("SOURCE_REGION");
  const action = useAsyncAction();
  useEffect(() => {
    if (state.data) {
      setPractice(state.data.practice);
      setAnswers(
        Object.fromEntries(
          state.data.practice.questions.map((question) => [
            question.id,
            question.selectedOptionIds ?? [],
          ]),
        ),
      );
      setHints({});
      setIndex(0);
    }
  }, [state.data]);
  useEffect(() => {
    if (
      practice?.mode !== "HARD" ||
      !practice.startedAt ||
      practice.status === "SUBMITTED"
    )
      return;
    const update = () => setNow(Date.now());
    update();
    const timer = setInterval(update, 1000);
    const subscription = AppState.addEventListener("change", update);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [practice?.mode, practice?.startedAt, practice?.status]);
  const remaining = practiceRemainingSeconds(
    practice?.startedAt ?? null,
    practice?.totalQuestions ?? 0,
    now,
  );
  const timeExpired =
    practice?.mode === "HARD" && Boolean(practice.startedAt) && remaining === 0;
  const rejected = practice?.questions.some(
    (question) => question.reviewDecision === "REJECTED",
  );
  const locked =
    state.data?.plan?.objective?.granularity === "MATERIAL" &&
    state.data?.plan?.tasks.some(
      (task) =>
        task.kind === "MATERIAL" &&
        task.status !== "CANCELLED" &&
        task.progress?.status !== "COMPLETED",
    );
  const planActive =
    !state.data?.plan ||
    ["ASSIGNED", "IN_PROGRESS"].includes(state.data.plan.status);
  const current = practice?.questions[index];
  const readonly =
    practice?.status === "SUBMITTED" ||
    !practice?.startedAt ||
    timeExpired ||
    rejected ||
    locked ||
    action.busy;
  const answered =
    practice?.questions.filter((question) => answers[question.id]?.length)
      .length ?? 0;
  async function update(
    operation: "start-easy" | "start-hard" | "submit" | "retry",
  ) {
    if (
      !practice ||
      locked ||
      rejected ||
      (operation !== "submit" && !planActive)
    )
      return;
    await action.run(async () => {
      const next =
        operation === "submit"
          ? await studentApi.submitPractice(
              accessToken!,
              practice.id,
              attemptId,
              practice.questions.map((question) => ({
                questionId: question.id,
                selectedOptionIds: answers[question.id] ?? [],
              })),
            )
          : operation === "retry"
            ? await studentApi.retryPractice(
                accessToken!,
                practice.id,
                attemptId,
                retryType,
              )
            : await studentApi.startPractice(
                accessToken!,
                practice.id,
                attemptId,
                operation === "start-hard" ? "HARD" : "EASY",
              );
      setPractice(next);
      setIndex(0);
      setHints({});
      setAnswers(
        Object.fromEntries(
          next.questions.map((question) => [
            question.id,
            question.selectedOptionIds ?? [],
          ]),
        ),
      );
      if (planId) await state.refresh();
    });
  }
  function submit() {
    Alert.alert(
      "Nộp bài luyện?",
      `Đã trả lời ${answered}/${practice?.questions.length ?? 0} câu.`,
      [
        { text: "Làm tiếp", style: "cancel" },
        { text: "Nộp bài", onPress: () => void update("submit") },
      ],
    );
  }
  return (
    <StudentPage
      title="Luyện tập thích ứng"
      subtitle={
        practice
          ? `Lượt ${practice.attemptNumber} · ${practice.totalQuestions} câu`
          : undefined
      }
      onBack={onBack}
    >
      <ErrorNotice message={action.error} />
      <DataState state={state}>
        {state.data?.plan?.materialStudy ? (
          <>
            <MaterialStudyPanel
              plan={state.data.plan}
              onNavigate={onNavigate}
            />
            {practice?.status === "SUBMITTED" ? (
              <Text variant="label" className="rounded-xl bg-brand-50 p-4 font-bold text-brand-700">
                {state.data.plan.materialStudy.passed
                  ? "Đã đạt ngưỡng hoàn thành."
                  : "Chưa đạt ngưỡng; xem lời giải, ôn lại mục liên quan rồi làm lại."}
              </Text>
            ) : null}
          </>
        ) : null}
        {locked ? (
          <AppCard className="p-5">
            <Text variant="label" className="font-normal text-orange-700">
              Mở và xác nhận đã đọc xong tài liệu trong lộ trình trước khi bắt
              đầu bài luyện.
            </Text>
            {planId ? (
              <AppButton
                className="mt-4"
                label="Về lộ trình"
                onPress={() => onNavigate({ screen: "plan", planId })}
              />
            ) : null}
          </AppCard>
        ) : null}
        {practice && !locked ? (
          <>
            {rejected ? (
              <Text variant="label" className="font-normal text-orange-700">
                Giáo viên đã bác bỏ câu hỏi trong bộ này. Chờ nội dung được điều
                chỉnh trước khi bắt đầu hoặc luyện lại.
              </Text>
            ) : null}
            {practice.mode === "HARD" &&
            practice.startedAt &&
            practice.status !== "SUBMITTED" ? (
              <AppCard className="p-5">
                <Text variant="label" className="font-bold text-muted">
                  {timeExpired
                    ? "Đã hết thời gian – hãy nộp bài"
                    : "Thời gian còn lại"}
                </Text>
                <Text variant="title" className="mt-2 font-extrabold text-brand-700">
                  {String(Math.floor(remaining / 60)).padStart(2, "0")}:
                  {String(remaining % 60).padStart(2, "0")}
                </Text>
              </AppCard>
            ) : null}
            {practice.status !== "SUBMITTED" && !practice.startedAt ? (
              <AppCard className="p-5">
                <Text variant="heading" className="font-bold text-ink">
                  Chọn chế độ luyện
                </Text>
                <Text variant="label" className="font-normal mt-3 text-muted">
                  Chế độ dễ có gợi ý. Chế độ khó giúp bạn tự kiểm tra kiến thức.
                </Text>
                <AppButton
                  className="mt-4"
                  label="Dễ – có thể dùng gợi ý"
                  disabled={action.busy || !planActive || rejected}
                  onPress={() => void update("start-easy")}
                />
                <AppButton
                  className="mt-3"
                  variant="secondary"
                  label="Khó – không có gợi ý"
                  disabled={action.busy || !planActive || rejected}
                  onPress={() => void update("start-hard")}
                />
              </AppCard>
            ) : null}
            {practice.status === "SUBMITTED" ? (
              <AppCard className="p-5">
                <Text variant="title" className="font-extrabold text-brand-700">
                  {practice.score ?? "—"}%
                </Text>
                <Text variant="label" className="font-normal mt-2 text-muted">
                  {practice.correctCount ?? "—"}/{practice.totalQuestions} câu
                  đúng · {practice.durationSeconds ?? "—"} giây
                </Text>
                <Text variant="caption" className="mt-2 text-muted">
                  {practice.assistance === "SYSTEM_HINTS_USED"
                    ? "Có dùng gợi ý hệ thống"
                    : "Không dùng gợi ý hệ thống"}
                </Text>
                {practice.feedback?.map((feedback, i) => (
                  <Text key={i} variant="label" className="font-normal mt-3 text-muted">
                    {feedback.topicName}: {feedback.recommendation} · Ôn lại{" "}
                    {dateLabel(feedback.reviewAt)}
                  </Text>
                ))}
                <Chips
                  label="Nội dung luyện lại"
                  value={retryType}
                  onChange={setRetryType}
                  items={[
                    { id: "SOURCE_REGION", label: "Theo vùng kiến thức" },
                    { id: "WRONG_QUESTIONS", label: "Câu trả lời sai" },
                  ]}
                />
                <AppButton
                  className="mt-4"
                  label="Tạo lượt luyện lại"
                  disabled={action.busy || !planActive || rejected}
                  onPress={() => void update("retry")}
                />
              </AppCard>
            ) : null}
            {current &&
            (practice.startedAt || practice.status === "SUBMITTED") ? (
              <>
                <Text variant="label" className="font-bold text-muted">
                  Câu {index + 1}/{practice.questions.length} ·{" "}
                  {current.topicName}
                </Text>
                <AppCard className="p-5">
                  <Text variant="heading" className="font-bold text-ink">
                    {current.content}
                  </Text>
                  {current.reviewDecision ? (
                    <Text variant="caption" className="mt-2 text-muted">
                      Giáo viên:{" "}
                      {current.reviewDecision === "CONFIRMED"
                        ? "Đã xác nhận"
                        : current.reviewDecision === "EDITED"
                          ? "Đã điều chỉnh"
                          : "Không sử dụng"}
                    </Text>
                  ) : null}
                  <View className="mt-4 gap-3">
                    {current.options.map((option) => {
                      const selected = answers[current.id]?.includes(option.id);
                      const correct =
                        practice.status === "SUBMITTED" &&
                        current.correctOptionIds?.includes(option.id);
                      return (
                        <Pressable
                          key={option.id}
                          accessibilityRole={
                            current.type === "MULTIPLE_CHOICE"
                              ? "checkbox"
                              : "radio"
                          }
                          accessibilityState={{
                            checked: selected,
                            disabled: readonly,
                          }}
                          disabled={readonly}
                          onPress={() =>
                            setAnswers((previous) => ({
                              ...previous,
                              [current.id]: choosePracticeOption(
                                previous[current.id] ?? [],
                                option.id,
                                current.type === "MULTIPLE_CHOICE",
                              ),
                            }))
                          }
                          className={`min-h-14 rounded-2xl border p-4 ${correct ? "border-emerald-400 bg-emerald-50" : selected ? "border-brand-400 bg-brand-50" : "border-slate-100 bg-slate-50"}`}
                        >
                          <Text variant="label" className="font-normal text-ink">
                            {option.label}. {option.text}
                            {correct ? " ✓" : ""}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {practice.status === "SUBMITTED" ? (
                    <Text variant="label" className="font-normal mt-4 text-muted">
                      {current.correct ? "Trả lời đúng." : "Cần ôn lại."}{" "}
                      {current.explanation}
                    </Text>
                  ) : null}
                  {practice.mode === "EASY" &&
                  practice.status !== "SUBMITTED" ? (
                    <AppButton
                      className="mt-4"
                      variant="secondary"
                      label="Xem gợi ý"
                      disabled={action.busy}
                      onPress={() =>
                        void action.run(async () => {
                          const hint = await studentApi.hint(
                            accessToken!,
                            practice.id,
                            attemptId,
                            current.id,
                          );
                          setHints((old) => ({
                            ...old,
                            [current.id]: hint.message,
                          }));
                        })
                      }
                    />
                  ) : null}
                  {hints[current.id] ? (
                    <Text variant="label" className="font-normal mt-3 text-orange-700">
                      {hints[current.id]}
                    </Text>
                  ) : null}
                  <FeedbackForm
                    key={current.id}
                    attemptId={attemptId}
                    targetKey={`QUESTION:${current.id}`}
                    label="Phản hồi câu hỏi AI"
                  />
                </AppCard>
                <View className="flex-row gap-3">
                  <AppButton
                    fullWidth={false}
                    className="flex-1"
                    label="Câu trước"
                    variant="secondary"
                    disabled={index === 0 || action.busy}
                    onPress={() => setIndex((value) => value - 1)}
                  />
                  <AppButton
                    fullWidth={false}
                    className="flex-1"
                    label="Câu tiếp"
                    variant="secondary"
                    disabled={
                      index >= practice.questions.length - 1 || action.busy
                    }
                    onPress={() => setIndex((value) => value + 1)}
                  />
                </View>
                <View className="flex-row flex-wrap gap-2">
                  {practice.questions.map((question, i) => (
                    <Pressable
                      key={question.id}
                      accessibilityLabel={`Câu ${i + 1}`}
                      onPress={() => setIndex(i)}
                      className={`size-11 items-center justify-center rounded-full ${i === index ? "bg-brand-600" : answers[question.id]?.length ? "bg-emerald-100" : "bg-white"}`}
                    >
                      <Text
                        variant="label" className={`font-bold ${i === index ? "text-white" : "text-ink"}`}
                      >
                        {i + 1}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {practice.status !== "SUBMITTED" ? (
                  <AppButton
                    label={`Nộp bài · ${answered}/${practice.questions.length} câu`}
                    disabled={action.busy || rejected}
                    onPress={submit}
                  />
                ) : null}
              </>
            ) : null}
            {practice.attemptHistory.length ? (
              <AppCard className="p-5">
                <Text variant="heading" className="font-bold text-ink">
                  Lịch sử bài luyện
                </Text>
                {practice.attemptHistory.map((item) => (
                  <View key={item.id} className="mt-4">
                    <Text variant="label" className="font-normal text-muted">
                      Lượt {item.attemptNumber} · {item.score ?? "—"}% ·{" "}
                      {dateLabel(item.submittedAt)}
                    </Text>
                    {item.status === "SUBMITTED" ? (
                      <AppButton
                        className="mt-2"
                        variant="secondary"
                        label="Xem chi tiết lượt này"
                        onPress={() =>
                          onNavigate({
                            screen: "practice-result",
                            practiceAttemptId: item.id,
                          })
                        }
                      />
                    ) : null}
                  </View>
                ))}
              </AppCard>
            ) : null}
          </>
        ) : null}
      </DataState>
    </StudentPage>
  );
}
export function PracticeResultScreen({
  practiceAttemptId,
  onBack,
}: {
  practiceAttemptId: string;
  onBack: () => void;
}) {
  const { accessToken } = useAuth();
  const state = useAsyncData(
    () => studentApi.practiceResult(accessToken!, practiceAttemptId),
    [accessToken, practiceAttemptId],
  );
  return (
    <StudentPage title="Kết quả bài luyện" onBack={onBack}>
      <DataState state={state}>
        {state.data ? (
          <>
            <AppCard className="p-5">
              <Text variant="title" className="font-extrabold text-brand-700">
                {state.data.score ?? "—"}%
              </Text>
              <Text variant="label" className="font-normal mt-3 text-muted">
                Lượt {state.data.attemptNumber} ·{" "}
                {state.data.correctCount ?? "—"}/{state.data.totalQuestions} câu
                đúng · {state.data.durationSeconds ?? "—"} giây
              </Text>
              <Text variant="caption" className="mt-2 text-muted">
                {dateLabel(state.data.submittedAt)} ·{" "}
                {state.data.assistance === "SYSTEM_HINTS_USED"
                  ? "Có dùng gợi ý"
                  : "Không dùng gợi ý hệ thống"}
              </Text>
            </AppCard>
            {state.data.questions.map((question, i) => (
              <QuestionResult key={question.id} question={question} index={i} />
            ))}
          </>
        ) : null}
      </DataState>
    </StudentPage>
  );
}
function QuestionResult({
  question,
  index,
}: {
  question: StudyPracticeQuestion;
  index: number;
}) {
  return (
    <AppCard className="p-5">
      <Text variant="caption" className="font-bold text-brand-700">
        Câu {index + 1} · {question.correct ? "Đúng" : "Sai / chưa trả lời"}
      </Text>
      <Text variant="body" className="mt-2 font-bold text-ink">
        {question.content}
      </Text>
      {question.options.map((option) => (
        <Text
          key={option.id}
          variant="label" className={`mt-3 ${question.correctOptionIds?.includes(option.id) ? "font-bold text-emerald-700" : "text-muted"}`}
        >
          {option.label}. {option.text}
          {question.selectedOptionIds?.includes(option.id) ? " ← Bạn chọn" : ""}
          {question.correctOptionIds?.includes(option.id) ? " ✓" : ""}
        </Text>
      ))}
      <Text variant="label" className="font-normal mt-4 text-muted">
        {question.explanation}
      </Text>
    </AppCard>
  );
}
