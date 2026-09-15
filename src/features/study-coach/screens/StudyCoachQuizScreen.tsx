import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import { colors } from "@/theme/colors";
import type { StudyCoachQuizAnswer, StudyCoachQuizAttempt, StudyCoachQuizQuestion, StudyCoachQuizState, StudyCoachQuizSummary } from "@/types/study-coach";

interface PendingAnswer { questionId: string; selectedOptionIndexes: number[]; clientEventId: string }

export function StudyCoachQuizScreen({ onBack, documentId }: { onBack?: () => void; documentId?: string }) {
  const { accessToken, user } = useAuth();
  const answerSubmittingRef = useRef(false);
  const quizSubmittingRef = useRef(false);
  const [quizzes, setQuizzes] = useState<StudyCoachQuizSummary[]>([]);
  const [quiz, setQuiz] = useState<StudyCoachQuizSummary | null>(null);
  const [state, setState] = useState<StudyCoachQuizState | null>(null);
  const [index, setIndex] = useState(0);
  const [selection, setSelection] = useState<number[]>([]);
  const [pendingAnswer, setPendingAnswer] = useState<PendingAnswer | null>(null);
  const [pendingSubmitId, setPendingSubmitId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const applyState = useCallback((next: StudyCoachQuizState) => {
    setState(next); setSelection([]); setPendingAnswer(null); setPendingSubmitId(null);
    if (next.status === "IN_PROGRESS") setIndex(next.currentQuestionIndex);
  }, []);
  const load = useCallback(async () => {
    if (!accessToken || user?.role !== "STUDENT") { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const response = await studyCoachApi.getQuizzes(accessToken, documentId); setQuizzes(response.items);
      const active = response.items.find((item) => item.activeAttemptId);
      if (active?.activeAttemptId) {
        const restored = await studyCoachApi.getQuizAttempt(accessToken, active.activeAttemptId);
        setQuiz(active); applyState(restored);
      }
    } catch (cause) { setError(messageOf(cause, "Không thể tải quiz.")); }
    finally { setLoading(false); }
  }, [accessToken, applyState, documentId, user?.role]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && !answerSubmittingRef.current && !quizSubmittingRef.current) void load();
    });
    return () => subscription.remove();
  }, [load]);

  async function start() {
    if (!accessToken || !quiz || quizSubmittingRef.current || !quiz.availableQuestionCount) return;
    quizSubmittingRef.current = true; setSubmitting(true); setError("");
    try { applyState(await studyCoachApi.startQuiz(accessToken, quiz.id, eventId("quiz-start"))); }
    catch (cause) { setError(messageOf(cause, "Không thể bắt đầu quiz.")); }
    finally { quizSubmittingRef.current = false; setSubmitting(false); }
  }
  const active = state?.status === "IN_PROGRESS" ? state : null;
  const question = active?.questions[index];
  const answer = question ? active?.answers.find((item) => item.questionId === question.questionId) : undefined;
  function toggle(questionValue: StudyCoachQuizQuestion, optionIndex: number) {
    if (answer || submitting) return;
    if (questionValue.type === "MULTIPLE_CHOICE") setSelection((value) => value.includes(optionIndex) ? value.filter((item) => item !== optionIndex) : [...value, optionIndex]);
    else setSelection([optionIndex]);
    setError("");
  }
  async function submitAnswer(existing?: PendingAnswer) {
    if (!accessToken || !active || !question || answerSubmittingRef.current) return;
    const request = existing ?? { questionId: question.questionId, selectedOptionIndexes: selection, clientEventId: eventId("quiz-answer") };
    if (!request.selectedOptionIndexes.length) { setError("Hãy chọn đáp án trước khi gửi."); return; }
    answerSubmittingRef.current = true; setSubmitting(true); setError(""); setPendingAnswer(request);
    try {
      const result = await studyCoachApi.submitQuizAnswer(accessToken, active.attemptId, request.questionId, request.selectedOptionIndexes, request.clientEventId);
      const saved: StudyCoachQuizAnswer = result;
      setState({ ...active, answeredCount: result.progress.answeredCount, unansweredCount: result.progress.totalQuestions - result.progress.answeredCount, questions: active.questions.map((item) => item.questionId === result.questionId ? { ...item, answerState: "ANSWERED" } : item), answers: [...active.answers.filter((item) => item.questionId !== result.questionId), saved] });
      setPendingAnswer(null);
    } catch (cause) { setError(messageOf(cause, "Không thể gửi câu trả lời.")); }
    finally { answerSubmittingRef.current = false; setSubmitting(false); }
  }
  async function finish(existing?: string) {
    if (!accessToken || !active || quizSubmittingRef.current) return;
    quizSubmittingRef.current = true; setSubmitting(true); setError("");
    const clientEventId = existing ?? eventId("quiz-submit"); setPendingSubmitId(clientEventId);
    try { applyState(await studyCoachApi.submitQuiz(accessToken, active.attemptId, clientEventId)); }
    catch (cause) { setError(messageOf(cause, "Không thể nộp quiz.")); }
    finally { quizSubmittingRef.current = false; setSubmitting(false); }
  }

  if (loading) return <Screen className="items-center justify-center"><ScreenState loading /></Screen>;
  return <Screen scrollable className="pb-32 pt-4" scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}>
    {onBack ? <Pressable accessibilityRole="button" accessibilityLabel="Quay lại Study Coach" onPress={onBack} className="mb-2 min-h-11 flex-row items-center"><Feather name="arrow-left" size={18} color={colors.muted} /><Text className="ml-2 font-bold text-muted">Study Coach</Text></Pressable> : null}
    <AppHeader eyebrow="AI Study Coach" title="Quiz lý thuyết" />
    {!state && !quiz ? <QuizList quizzes={quizzes} onSelect={setQuiz} error={error} onRetry={load} /> : null}
    {!state && quiz ? <QuizStart quiz={quiz} submitting={submitting} error={error} onStart={() => void start()} onBack={() => { setQuiz(null); setError(""); }} /> : null}
    {active && question ? <QuestionView attempt={active} question={question} index={index} selection={selection} answer={answer} submitting={submitting} error={error} pendingAnswer={pendingAnswer} pendingSubmitId={pendingSubmitId} onToggle={toggle} onSubmit={() => void submitAnswer()} onRetryAnswer={() => pendingAnswer && void submitAnswer(pendingAnswer)} onPrevious={() => { setSelection([]); setIndex((value) => Math.max(0, value - 1)); }} onNext={() => { setSelection([]); setError(""); setIndex((value) => Math.min(active.questions.length - 1, value + 1)); }} onFinish={() => void finish()} onRetryFinish={() => pendingSubmitId && void finish(pendingSubmitId)} /> : null}
    {state?.status === "SUBMITTED" ? <ResultView result={state} onRestart={() => { setState(null); setQuiz((currentQuiz) => currentQuiz ? { ...currentQuiz, activeAttemptId: null } : null); setError(""); }} /> : null}
  </Screen>;
}

function QuizList({ quizzes, onSelect, error, onRetry }: { quizzes: StudyCoachQuizSummary[]; onSelect: (quiz: StudyCoachQuizSummary) => void; error: string; onRetry: () => void }) {
  if (error) return <View className="mt-6"><ScreenState icon="wifi-off" title="Không thể tải quiz" message={error} onRetry={onRetry} /></View>;
  if (!quizzes.length) return <View className="mt-6"><ScreenState icon="help-circle" title="Chưa có quiz" message="Hãy xử lý tài liệu Study Coach để tạo ngân hàng câu hỏi." /></View>;
  return <View className="mt-6">{quizzes.map((item) => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Mở quiz ${item.title}`} onPress={() => onSelect(item)}><AppCard className="mt-3 p-5"><Text className="text-xs font-bold uppercase tracking-wider text-brand-700">{item.subject.name || "Study Coach"}</Text><Text className="mt-2 text-lg font-extrabold text-ink">{item.title}</Text><Text className="mt-2 text-sm text-muted">{item.document.name} · {item.availableQuestionCount} câu hợp lệ</Text>{item.activeAttemptId ? <Text className="mt-3 text-xs font-bold text-orange-700">Tiếp tục bài đang làm</Text> : null}</AppCard></Pressable>)}</View>;
}
function QuizStart({ quiz, submitting, error, onStart, onBack }: { quiz: StudyCoachQuizSummary; submitting: boolean; error: string; onStart: () => void; onBack: () => void }) { const actual = Math.min(quiz.availableQuestionCount, 30); return <AppCard className="mt-6 p-6"><Pressable accessibilityRole="button" onPress={onBack} className="min-h-11 justify-center"><Text className="font-bold text-muted">← Chọn tài liệu khác</Text></Pressable><Text className="mt-4 text-xl font-extrabold text-ink">{quiz.title}</Text><Text className="mt-2 text-sm leading-6 text-muted">{quiz.description || quiz.document.name}</Text><Text className="mt-3 text-sm font-semibold text-muted">Quiz tự động sử dụng {actual} câu hợp lệ, tối đa 30 câu.</Text>{error ? <ErrorText message={error} /> : null}<AppButton className="mt-5" label={quiz.activeAttemptId ? "Tiếp tục quiz" : "Bắt đầu quiz"} loading={submitting} disabled={!actual} onPress={onStart} /></AppCard>; }
function QuestionView({ attempt, question, index, selection, answer, submitting, error, pendingAnswer, pendingSubmitId, onToggle, onSubmit, onRetryAnswer, onPrevious, onNext, onFinish, onRetryFinish }: { attempt: StudyCoachQuizAttempt; question: StudyCoachQuizQuestion; index: number; selection: number[]; answer?: StudyCoachQuizAnswer; submitting: boolean; error: string; pendingAnswer: PendingAnswer | null; pendingSubmitId: string | null; onToggle: (question: StudyCoachQuizQuestion, index: number) => void; onSubmit: () => void; onRetryAnswer: () => void; onPrevious: () => void; onNext: () => void; onFinish: () => void; onRetryFinish: () => void }) {
  const last = index === attempt.questions.length - 1;
  return <View className="mt-6"><View className="flex-row justify-between"><Text className="text-xs font-bold text-muted">Câu {index + 1}/{attempt.totalQuestions}</Text><Text className="text-xs font-bold text-brand-700">{attempt.answeredCount} đã trả lời</Text></View><View className="mt-2 h-2 overflow-hidden rounded-full bg-white"><View className="h-full rounded-full bg-brand-600" style={{ width: `${((index + 1) / attempt.totalQuestions) * 100}%` }} /></View><AppCard className="mt-5 p-6"><Text className="text-xs font-bold uppercase tracking-wider text-brand-700">{question.type.replaceAll("_", " ")}</Text><Text className="mt-4 text-xl font-extrabold leading-8 text-ink">{question.content}</Text><View className="mt-5 gap-3">{question.options.map((option, optionIndex) => { const selected = answer ? answer.selectedOptionIndexes.includes(optionIndex) : selection.includes(optionIndex); return <Pressable key={option.id} accessibilityRole={question.type === "MULTIPLE_CHOICE" ? "checkbox" : "radio"} accessibilityState={{ checked: selected, disabled: Boolean(answer) || submitting }} disabled={Boolean(answer) || submitting} onPress={() => onToggle(question, optionIndex)} className={`min-h-16 flex-row items-center rounded-3xl border p-4 ${selected ? "border-brand-500 bg-brand-50" : "border-slate-100 bg-white"}`}><Text className="w-8 font-extrabold text-brand-700">{option.label}</Text><Text className="flex-1 text-base leading-6 text-ink">{option.text}</Text></Pressable>; })}</View>{answer ? <View className={`mt-5 flex-row items-center rounded-2xl p-4 ${answer.isCorrect ? "bg-emerald-50" : "bg-red-50"}`}><Feather name={answer.isCorrect ? "check-circle" : "x-circle"} size={20} color={answer.isCorrect ? "#047857" : "#be123c"} /><Text className={`ml-2 font-bold ${answer.isCorrect ? "text-emerald-700" : "text-red-700"}`}>{answer.isCorrect ? "Chính xác" : "Chưa chính xác"}</Text></View> : null}{error ? <ErrorText message={error} /> : null}{!answer ? <AppButton className="mt-5" label="Gửi đáp án" loading={submitting && Boolean(pendingAnswer)} disabled={!selection.length} onPress={onSubmit} /> : null}<View className="mt-3 flex-row gap-3"><AppButton fullWidth={false} className="flex-1" variant="secondary" label="Câu trước" disabled={index === 0 || submitting} onPress={onPrevious} />{!last ? <AppButton fullWidth={false} className="flex-1" variant="secondary" label={answer ? "Câu tiếp" : "Bỏ qua"} disabled={submitting} onPress={onNext} /> : null}</View>{last || attempt.answeredCount === attempt.totalQuestions ? <AppButton className="mt-3" label="Nộp quiz" loading={submitting && Boolean(pendingSubmitId)} onPress={onFinish} /> : null}{error && pendingAnswer ? <AppButton className="mt-3" variant="secondary" label="Gửi lại cùng request" onPress={onRetryAnswer} /> : null}{error && pendingSubmitId ? <AppButton className="mt-3" variant="secondary" label="Thử nộp lại" onPress={onRetryFinish} /> : null}</AppCard></View>;
}
function ResultView({ result, onRestart }: { result: Extract<StudyCoachQuizState, { status: "SUBMITTED" }>; onRestart: () => void }) { return <AppCard className="mt-6 items-center p-6"><Feather name="check-circle" size={42} color="#047857" /><Text className="mt-4 text-2xl font-extrabold text-ink">Hoàn thành quiz</Text><Text className="mt-4 text-4xl font-extrabold text-brand-700">{result.correctCount}/{result.totalQuestions}</Text><Text className="mt-2 text-lg font-bold text-muted">{result.percentage}%</Text><View className="mt-6 w-full flex-row gap-2"><Metric label="Đúng" value={result.correctCount} /><Metric label="Sai" value={result.incorrectCount} /><Metric label="Bỏ trống" value={result.unansweredCount} /></View><View className="mt-5 w-full gap-2">{result.questions.map((question) => <View key={question.questionId} className="flex-row items-start rounded-2xl bg-slate-50 p-4"><Feather name={question.isCorrect ? "check-circle" : "x-circle"} size={18} color={question.isCorrect ? "#047857" : "#be123c"} /><View className="ml-3 flex-1"><Text className="text-xs font-bold text-muted">Câu {question.order}</Text><Text className="mt-1 text-sm font-semibold leading-5 text-ink">{question.content}</Text></View></View>)}</View><AppButton className="mt-6" label="Làm lượt mới" onPress={onRestart} /></AppCard>; }
function Metric({ label, value }: { label: string; value: number }) { return <View className="flex-1 items-center rounded-2xl bg-slate-50 p-3"><Text className="text-xl font-extrabold text-ink">{value}</Text><Text className="text-xs font-bold text-muted">{label}</Text></View>; }
function ErrorText({ message }: { message: string }) { return <Text accessibilityRole="alert" className="mt-4 rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700">{message}</Text>; }
function eventId(scope: string) { return `${scope}-${Date.now()}-${Math.random().toString(36).slice(2)}`; }
function messageOf(cause: unknown, fallback: string) { return cause instanceof Error ? cause.message : fallback; }
