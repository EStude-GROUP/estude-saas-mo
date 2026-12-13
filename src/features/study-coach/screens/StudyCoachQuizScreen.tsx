import { Alert } from "@/lib/alert";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { AppTextField } from "@/components/ui/AppTextField";
import { AppText as Text } from "@/components/ui/Typography";
import { ScreenState } from "@/components/ui/ScreenState";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import { readLearningState, saveLearningState } from "@/lib/learning-storage";
import { exportQuizPdf } from "@/lib/quiz-export";
import {
  ErrorNotice,
  LabelValue,
  dateLabel,
} from "@/features/student/components/StudentUI";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import type {
  StudyCoachQuizState,
  StudyCoachQuizSummary,
  StudyCoachQuizHistoryItem,
} from "@/types/study-coach";
interface PendingAnswer {
  clear?: boolean;
  questionId: string;
  selectedOptionIndexes: number[];
  textAnswer?: string;
  clientEventId: string;
}
const eventId = (scope: string) =>
  `${scope}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function StudyCoachQuizScreen({
  onBack,
  documentId,
}: {
  onBack?: () => void;
  documentId?: string;
}) {
  const { accessToken, user } = useAuth();
  const action = useAsyncAction();
  const [quizzes, setQuizzes] = useState<StudyCoachQuizSummary[]>([]);
  const [history, setHistory] = useState<StudyCoachQuizHistoryItem[]>([]);
  const [quiz, setQuiz] = useState<StudyCoachQuizSummary | null>(null);
  const [state, setState] = useState<StudyCoachQuizState | null>(null);
  const [index, setIndex] = useState(0);
  const [selection, setSelection] = useState<number[]>([]);
  const [textAnswer, setTextAnswer] = useState("");
  const [draftSelections, setDraftSelections] = useState<
    Record<string, number[]>
  >({});
  const [draftTextAnswers, setDraftTextAnswers] = useState<
    Record<string, string>
  >({});
  const [flags, setFlags] = useState<string[]>([]);
  const [pendingAnswer, setPendingAnswer] = useState<PendingAnswer | null>(
    null,
  );
  const [pendingSubmitId, setPendingSubmitId] = useState<string | null>(null);
  const startId = useRef<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [readingHistory, setReadingHistory] = useState(false);
  const active = state?.status === "IN_PROGRESS" ? state : null;
  const question = active?.questions[index];
  const answer = active?.answers.find(
    (item) => item.questionId === question?.questionId,
  );
  const key = (attemptId: string) => `quiz-${user?.id}-${attemptId}`;
  async function apply(next: StudyCoachQuizState) {
    setState(next);
    setDraftSelections({});
    setDraftTextAnswers({});
    setSelection([]);
    setTextAnswer("");
    setPendingAnswer(null);
    setPendingSubmitId(null);
    if (next.status === "IN_PROGRESS") {
      setIndex(next.currentQuestionIndex);
      const savedAnswer = next.answers.find((item) => item.questionId === next.questions[next.currentQuestionIndex]?.questionId);
      setSelection(savedAnswer?.selectedOptionIndexes ?? []);
      setTextAnswer(savedAnswer?.textAnswer ?? "");
      const saved = await readLearningState<{ flags?: string[] }>(
        key(next.attemptId),
      );
      setFlags(
        Array.isArray(saved?.flags)
          ? saved.flags.filter((id) =>
              next.questions.some((item) => item.questionId === id),
            )
          : [],
      );
    } else saveLearningState(key(next.attemptId), null);
  }
  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [response, past] = await Promise.all([
        studyCoachApi.getQuizzes(accessToken, documentId),
        studyCoachApi.quizHistory(accessToken, documentId),
      ]);
      setQuizzes(response.items);
      setHistory(past.items);
    } catch (cause) {
      setLoadError(
        cause instanceof Error ? cause.message : "Không thể tải quiz.",
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, documentId]);
  useEffect(() => {
    void load();
  }, [load]);
  async function start() {
    if (!quiz || !accessToken) return;
    await action.run(async () => {
      setReadingHistory(false);
      if (quiz.activeAttemptId)
        await apply(
          await studyCoachApi.getQuizAttempt(accessToken, quiz.activeAttemptId),
        );
      else {
        startId.current ??= eventId("quiz-start");
        await apply(
          await studyCoachApi.startQuiz(accessToken, quiz.id, startId.current),
        );
        startId.current = null;
      }
    });
  }
  function go(next: number) {
    if (action.busy || pendingAnswer || pendingSubmitId) return;
    const questionId = active?.questions[next]?.questionId;
    if (!questionId) return;
    setIndex(next);
    setSelection(draftSelections[questionId] ?? active?.answers.find((item) => item.questionId === questionId)?.selectedOptionIndexes ?? []);
    setTextAnswer(draftTextAnswers[questionId] ?? active?.answers.find((item) => item.questionId === questionId)?.textAnswer ?? "");
  }
  async function submit(existing?: PendingAnswer) {
    if (!accessToken || !active || !question || (pendingAnswer && !existing) || pendingSubmitId) return;
    await action.run(async () => {
      const payload: PendingAnswer = existing ?? {
        questionId: question.questionId,
        selectedOptionIndexes: selection,
        textAnswer:
          question.type === "FILL_BLANK" ? textAnswer.trim() : undefined,
        clientEventId: eventId("quiz-answer"),
      };
      if (
        !payload.clear && (question.type === "FILL_BLANK"
          ? !payload.textAnswer
          : !payload.selectedOptionIndexes.length)
      )
        throw new Error(
          "Nhập câu trả lời hoặc chọn đáp án trước khi xác nhận.",
        );
      setPendingAnswer(payload);
      const saved = await studyCoachApi.submitQuizAnswer(
        accessToken,
        active.attemptId,
        payload.questionId,
        payload.selectedOptionIndexes,
        payload.clientEventId,
        payload.textAnswer,
      );
      setState({
        ...active,
        answeredCount: saved.progress.answeredCount,
        unansweredCount: active.totalQuestions - saved.progress.answeredCount,
        answers: [
          ...active.answers.filter(
            (item) => item.questionId !== saved.questionId,
          ),
          ...(payload.clear ? [] : [saved]),
        ],
      });
      setPendingAnswer(null);
      setDraftSelections((previous) => {
        const next = { ...previous };
        delete next[payload.questionId];
        return next;
      });
      setDraftTextAnswers((previous) => {
        const next = { ...previous };
        delete next[payload.questionId];
        return next;
      });
      if (!payload.clear && index < active.questions.length - 1) {
        const nextIndex = index + 1;
        const nextId = active.questions[nextIndex].questionId;
        setIndex(nextIndex);
        setSelection(draftSelections[nextId] ?? active.answers.find((item) => item.questionId === nextId)?.selectedOptionIndexes ?? []);
        setTextAnswer(draftTextAnswers[nextId] ?? active.answers.find((item) => item.questionId === nextId)?.textAnswer ?? "");
      } else {
        setSelection(payload.clear ? [] : saved.selectedOptionIndexes);
        setTextAnswer(payload.clear ? "" : saved.textAnswer ?? "");
      }
    });
  }
  async function finish(existing?: string) {
    if (!accessToken || !active) return;
    await action.run(async () => {
      const submissionId = existing ?? eventId("quiz-submit");
      setPendingSubmitId(submissionId);
      for (const q of active.questions) {
        const id = q.questionId;
        if (!(id in draftSelections) && !(id in draftTextAnswers)) continue;
        const selected = draftSelections[id] ?? [];
        const text = draftTextAnswers[id]?.trim();
        const previous = active.answers.find((item) => item.questionId === id);
        if (!selected.length && !text && !previous) continue;
        await studyCoachApi.submitQuizAnswer(accessToken, active.attemptId, id, selected, `${submissionId}-${q.order}`, q.type === "FILL_BLANK" ? text : undefined);
      }
      await apply(
        await studyCoachApi.submitQuiz(accessToken, active.attemptId, submissionId),
      );
      void load();
    });
  }
  function toggleFlag() {
    if (!active || !question) return;
    const next = flags.includes(question.questionId)
      ? flags.filter((id) => id !== question.questionId)
      : [...flags, question.questionId];
    setFlags(next);
    saveLearningState(key(active.attemptId), { flags: next });
  }
  function hub() {
    if (action.busy) return;
    setState(null);
    setDraftSelections({});
    setDraftTextAnswers({});
    setQuiz(null);
    setSelection([]);
    setTextAnswer("");
    setPendingAnswer(null);
    setPendingSubmitId(null);
    setReadingHistory(false);
    void load();
  }
  return (
    <Screen
      scrollable
      className="pb-32 pt-4"
      scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}
    >
      {onBack ? (
        <AppButton label="← Study Coach" variant="ghost" onPress={onBack} />
      ) : null}
      <Text variant="display" className="mt-4 font-bold text-ink">Quiz lý thuyết</Text>
      <ErrorNotice message={action.error ?? loadError} />
      {loading && !state ? (
        <ScreenState loading />
      ) : !state && !quiz ? (
        <View className="mt-5 gap-3">
          {loadError ? (
            <AppButton label="Thử tải lại" onPress={() => void load()} />
          ) : null}
          <Text variant="heading" className="font-bold text-ink">Chọn bài luyện</Text>
          {quizzes.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              onPress={() => {
                startId.current = null;
                setQuiz(item);
              }}
            >
              <AppCard className="p-5">
                <Text variant="heading" className="font-bold text-ink">{item.title}</Text>
                <Text variant="label" className="font-normal mt-2 text-muted">
                  {item.document.name} · {item.availableQuestionCount} câu
                </Text>
                {item.activeAttemptId ? (
                  <Text variant="label" className="mt-2 font-bold text-amber-700">
                    Có bài đang làm · Tiếp tục →
                  </Text>
                ) : null}
              </AppCard>
            </Pressable>
          ))}
          {!quizzes.length && !loadError ? (
            <ScreenState
              title="Chưa có quiz"
              message="Tải tài liệu Study Coach và xử lý để tạo câu hỏi."
            />
          ) : null}
          <Text variant="heading" className="mt-5 font-bold text-ink">
            Lịch sử làm bài
          </Text>
          {history.map((item) => (
            <Pressable
              key={item.attemptId}
              accessibilityRole="button"
              disabled={action.busy}
              onPress={() =>
                void action.run(async () => {
                  setReadingHistory(true);
                  await apply(
                    await studyCoachApi.getQuizAttempt(
                      accessToken!,
                      item.attemptId,
                    ),
                  );
                })
              }
            >
              <AppCard className="p-4">
                <Text variant="label" className="font-bold text-ink">{item.title}</Text>
                <LabelValue
                  label="Kết quả"
                  value={`${item.correctCount}/${item.totalQuestions} · ${item.percentage}%`}
                />
                <LabelValue
                  label="Đã nộp"
                  value={dateLabel(item.submittedAt)}
                />
                <LabelValue
                  label="Thời gian"
                  value={`${item.durationSeconds} giây`}
                />
              </AppCard>
            </Pressable>
          ))}
          {!history.length ? (
            <Text variant="label" className="font-normal text-muted">
              Chưa có bài luyện đã nộp.
            </Text>
          ) : null}
        </View>
      ) : null}
      {!state && quiz ? (
        <AppCard className="mt-5 gap-4 p-5">
          <AppButton
            label="← Danh sách bài luyện"
            variant="ghost"
            onPress={hub}
          />
          <Text variant="heading" className="font-bold text-ink">{quiz.title}</Text>
          <Text variant="label" className="font-normal text-muted">
            {quiz.description || quiz.document.name} · Tối đa{" "}
            {Math.min(30, quiz.availableQuestionCount)} câu
          </Text>
          <AppButton
            label={
              quiz.activeAttemptId ? "Tiếp tục bài đang làm" : "Bắt đầu làm bài"
            }
            disabled={!quiz.availableQuestionCount}
            loading={action.busy}
            onPress={() => void start()}
          />
          <AppButton
            label="Xuất câu hỏi PDF"
            variant="secondary"
            disabled={action.busy || !quiz.availableQuestionCount}
            onPress={() =>
              void action.run(async () =>
                exportQuizPdf(
                  await studyCoachApi.quizExport(accessToken!, quiz.id),
                ),
              )
            }
          />
        </AppCard>
      ) : null}
      {active && question ? (
        <View className="mt-5 gap-4">
          <Text variant="label" className="font-bold text-muted">
            Câu {index + 1}/{active.totalQuestions} · {active.answeredCount} đã
            trả lời · {flags.length} đánh dấu
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {active.questions.map((item, i) => (
              <Pressable
                key={item.questionId}
                accessibilityRole="button"
                accessibilityLabel={`Câu ${i + 1}${flags.includes(item.questionId) ? ", đánh dấu" : ""}`}
                accessibilityState={{ selected: i === index }}
                onPress={() => go(i)}
                className={`size-11 items-center justify-center rounded-xl ${i === index ? "bg-brand-600" : active.answers.some((entry) => entry.questionId === item.questionId) ? "bg-emerald-100" : "bg-white"}`}
              >
                <Text
                  variant="label" className={`font-bold ${i === index ? "text-white" : "text-ink"}`}
                >
                  {i + 1}
                  {flags.includes(item.questionId) ? "•" : ""}
                </Text>
              </Pressable>
            ))}
          </View>
          <AppCard className="gap-4 p-5">
            <AppButton
              label={
                flags.includes(question.questionId)
                  ? "Đã đánh dấu · Bỏ đánh dấu"
                  : "Đánh dấu câu này"
              }
              variant="ghost"
              onPress={toggleFlag}
            />
            <Text variant="heading" className="font-bold text-ink">
              {question.content}
            </Text>
            {question.type === "FILL_BLANK" ? (
              <AppTextField
                label="Câu trả lời"
                value={textAnswer}
                onChangeText={(text) => {
                  setTextAnswer(text);
                  setDraftTextAnswers((previous) => ({
                    ...previous,
                    [question.questionId]: text,
                  }));
                }}
                editable={
                  !action.busy && !pendingAnswer && !pendingSubmitId
                }
                maxLength={500}
                placeholder="Nhập từ hoặc cụm từ còn thiếu"
              />
            ) : (
              question.options.map((option, optionIndex) => {
                const checked = (
                  selection
                ).includes(optionIndex);
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole={
                      question.type === "MULTIPLE_CHOICE" ? "checkbox" : "radio"
                    }
                    accessibilityState={{ checked }}
                    disabled={
                      action.busy ||
                      !!pendingAnswer ||
                      !!pendingSubmitId
                    }
                    onPress={() => {
                      const next =
                        question.type === "MULTIPLE_CHOICE"
                          ? selection.includes(optionIndex)
                            ? selection.filter((id) => id !== optionIndex)
                            : [...selection, optionIndex]
                          : selection.includes(optionIndex) ? [] : [optionIndex];
                      setSelection(next);
                      setDraftSelections((previous) => ({
                        ...previous,
                        [question.questionId]: next,
                      }));
                      if (question.type !== "MULTIPLE_CHOICE")
                        void submit({
                          questionId: question.questionId,
                          selectedOptionIndexes: next,
                          clear: !next.length,
                          clientEventId: eventId("quiz-answer"),
                        });
                    }}
                    className={`min-h-14 rounded-2xl border p-4 ${checked ? "border-brand-500 bg-brand-50" : "border-line bg-white"}`}
                  >
                    <Text variant="body" className="text-ink">
                      {option.label}. {option.text}
                    </Text>
                  </Pressable>
                );
              })
            )}
            {(
              <AppButton
                label="Xác nhận câu trả lời"
                loading={action.busy}
                disabled={
                  !!pendingAnswer ||
                  !!pendingSubmitId ||
                  (question.type === "FILL_BLANK"
                    ? !textAnswer.trim()
                    : !selection.length)
                }
                onPress={() => void submit()}
              />
            )}
            {answer || selection.length || textAnswer ? <AppButton label="Xóa lựa chọn" variant="secondary" disabled={action.busy || !!pendingAnswer || !!pendingSubmitId} onPress={() => void submit({ questionId: question.questionId, selectedOptionIndexes: [], clear: true, clientEventId: eventId("quiz-clear") })} /> : null}
            {pendingAnswer ? (
              <AppButton
                label="Gửi lại câu trả lời"
                variant="secondary"
                disabled={action.busy}
                onPress={() => void submit(pendingAnswer)}
              />
            ) : null}
            <View className="flex-row gap-3">
              <AppButton
                fullWidth={false}
                className="flex-1"
                label="Câu trước"
                variant="secondary"
                disabled={
                  index === 0 ||
                  action.busy ||
                  !!pendingAnswer ||
                  !!pendingSubmitId
                }
                onPress={() => go(index - 1)}
              />
              <AppButton
                fullWidth={false}
                className="flex-1"
                label="Câu tiếp"
                variant="secondary"
                disabled={
                  index === active.questions.length - 1 ||
                  action.busy ||
                  !!pendingAnswer ||
                  !!pendingSubmitId
                }
                onPress={() => go(index + 1)}
              />
            </View>
            <AppButton
              label={pendingSubmitId ? "Thử nộp lại" : "Nộp quiz"}
              disabled={action.busy || !!pendingAnswer}
              onPress={() =>
                pendingSubmitId
                  ? void finish(pendingSubmitId)
                  : Alert.alert(
                      "Nộp bài luyện?",
                      "Bạn vẫn có thể quay lại sửa trước khi nộp. Các lựa chọn hiện tại sẽ được lưu và chấm khi nộp bài.",
                      [
                        { text: "Tiếp tục làm", style: "cancel" },
                        { text: "Nộp bài", onPress: () => void finish() },
                      ],
                    )
              }
            />
          </AppCard>
        </View>
      ) : null}
      {state?.status === "SUBMITTED" ? (
        <View className="mt-5 gap-4">
          <AppCard className="p-5">
            <Text variant="heading" className="font-bold text-ink">{state.title}</Text>
            <Text className="mt-3 text-4xl font-bold text-brand-700">
              {state.correctCount}/{state.totalQuestions}
            </Text>
            <LabelValue label="Kết quả" value={`${state.percentage}%`} />
            <LabelValue
              label="Sai / Bỏ trống"
              value={`${state.incorrectCount} / ${state.unansweredCount}`}
            />
            <LabelValue
              label="Thời gian làm"
              value={`${state.durationSeconds} giây`}
            />
            <AppButton
              label={
                readingHistory ? "Về lịch sử" : "Chọn bài luyện / Làm lượt mới"
              }
              variant="secondary"
              className="mt-4"
              onPress={hub}
            />
          </AppCard>
          {state.questions.map((item) => (
            <AppCard key={item.questionId} className="p-5">
              <Text
                variant="label" className={`font-bold ${item.isCorrect ? "text-emerald-700" : "text-rose-700"}`}
              >
                Câu {item.order} ·{" "}
                {item.selectedOptionIndexes.length === 0 && !item.textAnswer
                  ? "Bỏ trống"
                  : item.isCorrect
                    ? "Đúng"
                    : "Sai"}
              </Text>
              <Text variant="body" className="mt-2 font-bold text-ink">
                {item.content}
              </Text>
              {item.type === "FILL_BLANK" ? (
                <>
                  <LabelValue
                    label="Bạn trả lời"
                    value={item.textAnswer || "Chưa trả lời"}
                  />
                  <LabelValue
                    label="Đáp án chấp nhận"
                    value={item.correctAnswers?.join(" / ") || "—"}
                  />
                </>
              ) : (
                item.options.map((option, i) => (
                  <Text
                    key={option.id}
                    variant="label" className={`mt-2 ${item.correctOptionIndexes?.includes(i) || item.correctAnswers.includes(option.text) ? "font-bold text-emerald-700" : item.selectedOptionIndexes.includes(i) ? "font-bold text-rose-700" : "text-muted"}`}
                  >
                    {option.label}. {option.text}
                    {item.correctOptionIndexes?.includes(i) || item.correctAnswers.includes(option.text) ? " · Đáp án đúng" : ""}
                    {item.selectedOptionIndexes.includes(i)
                      ? " · Bạn chọn"
                      : ""}
                  </Text>
                ))
              )}
              {!item.isCorrect && item.answerFeedback ? <Text variant="body" className="mt-3 font-bold text-rose-700">{item.answerFeedback}</Text> : null}
              {item.explanation ? <Text variant="body" className="mt-3 text-ink">Giải thích đáp án và lỗi sai: {item.explanation}</Text> : null}
              {item.sourceReferences?.map((source, i) => <Text key={i} variant="caption" className="mt-2 text-muted">Trang {source.pageNumber}: “{source.excerpt}”</Text>)}
            </AppCard>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
