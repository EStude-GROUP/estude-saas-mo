import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { AppText as Text, AppTextInput as TextInput } from "@/components/ui/Typography";
import { DashedDivider } from "@/components/ui/DashedDivider";
import { ScreenState } from "@/components/ui/ScreenState";
import { useAuth } from "@/features/auth/context/AuthContext";
import { learningApi } from "@/features/learning/api/learning-api";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type { Exam, ExamAnswer, ExamAttemptDetail, ExamQuestion } from "@/types/learning";

export function ExamsScreen({ onExamModeChange, initialExamId, onDeepLinkHandled }: {
  onExamModeChange?: (active: boolean) => void;
  initialExamId?: string | null;
  onDeepLinkHandled?: () => void;
}) {
  const { user, accessToken } = useAuth();
  const state = useAsyncData(() => accessToken ? learningApi.getExams(accessToken) : Promise.resolve([]), [accessToken]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const requestedDeepLink = useRef<string | null>(null);
  const teacher = user?.role === "TEACHER";

  useEffect(() => {
    if (!initialExamId) { requestedDeepLink.current = null; return; }
    if (!accessToken || requestedDeepLink.current === initialExamId) return;
    requestedDeepLink.current = initialExamId;
    void learningApi.getExam(accessToken, initialExamId).then(setSelectedExam)
      .catch((cause: unknown) => Alert.alert('Không thể mở bài thi', cause instanceof Error ? cause.message : 'Vui lòng thử lại.'))
      .finally(() => onDeepLinkHandled?.());
  }, [accessToken, initialExamId, onDeepLinkHandled]);

  useEffect(() => {
    onExamModeChange?.(Boolean(attemptId));
    return () => onExamModeChange?.(false);
  }, [attemptId, onExamModeChange]);

  if (accessToken && attemptId) return <ExamAttemptScreen accessToken={accessToken} attemptId={attemptId} onExit={() => { setAttemptId(null); setSelectedExam(null); void state.reload(); }} />;
  if (accessToken && selectedExam && user?.role === "STUDENT") return <StudentExamDetail accessToken={accessToken} initialExam={selectedExam} onBack={() => setSelectedExam(null)} onOpenAttempt={setAttemptId} />;

  return <Screen scrollable className="pb-32 pt-4"><AppHeader eyebrow={teacher ? "Soạn, xuất bản và theo dõi" : "Bài thi và kết quả"} title={teacher ? "Bài kiểm tra" : "Bài thi của bạn"} /><View className="mt-6">{state.isLoading ? <ScreenState loading /> : state.error ? <ScreenState icon="wifi-off" title="Không thể tải bài thi" message={state.error} onRetry={() => void state.reload()} /> : state.data?.length ? <View className="gap-3">{state.data.map((exam, index) => <ExamCard key={exam.id} exam={exam} index={index} teacher={teacher} onPress={user?.role === "STUDENT" ? () => setSelectedExam(exam) : undefined} />)}</View> : <ScreenState icon="clipboard" title="Chưa có bài thi" message={teacher ? "Bài thi bạn tạo sẽ xuất hiện tại đây." : "Bạn chưa có bài thi nào cần thực hiện."} />}</View></Screen>;
}

function ExamCard({ exam, index, teacher, onPress }: { exam: Exam; index: number; teacher: boolean; onPress?: () => void }) {
  const status = teacher ? teacherStatus(exam) : studentStatus(exam);
  return <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? "button" : undefined}><AppCard className="overflow-hidden p-4"><View className={`absolute left-0 top-4 h-12 w-1 rounded-r-full ${["bg-brand-400", "bg-orange-400", "bg-emerald-400"][index % 3]}`} /><View className="flex-row items-start justify-between gap-3"><View className="min-w-0 flex-1"><Text className="text-sm font-semibold text-subtle">{exam.subjectName} · {exam.className}</Text><Text className="mt-1.5 text-lg font-extrabold leading-6 text-ink">{exam.title}</Text></View><View className="rounded-full bg-slate-50 px-3 py-1.5"><Text className="text-xs font-bold text-muted">{status}</Text></View></View><DashedDivider /><View className="mt-2 flex-row flex-wrap gap-x-5 gap-y-2"><Meta icon="clock" text={`${exam.settings.durationMinutes} phút`} /><Meta icon="award" text={`${exam.totalPoints} điểm`} /><Meta icon="calendar" text={formatDate(exam.settings.startsAt)} />{exam.requiresAccessCode ? <Meta icon="lock" text="Có mã bảo vệ" /> : null}</View>{onPress ? <View className="mt-3 flex-row items-center justify-end gap-1"><Text className="text-sm font-bold text-brand-700">Mở bài thi</Text><Feather name="chevron-right" size={16} color={colors.brand[700]} /></View> : null}</AppCard></Pressable>;
}

function StudentExamDetail({ accessToken, initialExam, onBack, onOpenAttempt }: { accessToken: string; initialExam: Exam; onBack: () => void; onOpenAttempt: (id: string) => void }) {
  const [exam, setExam] = useState(initialExam);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [codePrompt, setCodePrompt] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const [showCode, setShowCode] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    learningApi.getExam(accessToken, initialExam.id).then((value) => { if (active) setExam(value); }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Không thể tải bài thi"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, initialExam.id]);

  async function start(code?: string) {
    if (exam.requiresAccessCode && code === undefined) { setCodePrompt(true); return; }
    setStarting(true); setError("");
    try { const attempt = await learningApi.startExam(accessToken, exam.id, code); setCodePrompt(false); onOpenAttempt(attempt.id); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể bắt đầu bài thi"); }
    finally { setStarting(false); }
  }

  const status = exam.studentStatus ?? "UPCOMING";
  const currentAttempt = exam.currentAttempt;
  const canStart = status === "AVAILABLE" || exam.canStart === true;
  return <Screen scrollable className="pb-12 pt-4" scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}><BackButton label="Danh sách bài thi" onPress={onBack} /><AppHeader eyebrow={`${exam.subjectName} · ${exam.className}`} title={exam.title} />{loading ? <View className="mt-8"><ScreenState loading /></View> : null}{error ? <Text accessibilityRole="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</Text> : null}<AppCard className="mt-7 p-6"><Text className="text-xs font-bold uppercase tracking-wider text-brand-700">Thông tin bài thi</Text><Text className="mt-4 text-sm leading-6 text-muted">{exam.description || "Giáo viên không cung cấp mô tả."}</Text><DashedDivider /><View className="gap-3"><Meta icon="calendar" text={`Bắt đầu: ${formatDateTime(exam.settings.startsAt)}`} /><Meta icon="clock" text={`Thời lượng: ${exam.settings.durationMinutes} phút`} /><Meta icon="help-circle" text={`${exam.questions.length} câu · ${exam.totalPoints} điểm`} /><Meta icon="repeat" text={`Còn ${exam.attemptsRemaining ?? exam.settings.attemptsAllowed} lượt`} /></View></AppCard><View className="mt-6">{status === "IN_PROGRESS" && currentAttempt ? <AppButton label="Tiếp tục làm bài" onPress={() => onOpenAttempt(currentAttempt.id)} /> : null}{status === "SUBMITTED" && currentAttempt ? <AppButton label="Xem kết quả" variant="secondary" onPress={() => onOpenAttempt(currentAttempt.id)} /> : null}{canStart ? <AppButton className={status === "SUBMITTED" ? "mt-3" : ""} label={exam.attemptsUsed ? "Bắt đầu lượt mới" : "Bắt đầu làm bài"} loading={starting} onPress={() => void start()} /> : null}{status === "UPCOMING" ? <AppButton label="Chưa đến thời gian mở bài" disabled /> : null}{status === "ENDED" ? <AppButton label="Bài kiểm tra đã kết thúc" disabled /> : null}</View><Modal visible={codePrompt} transparent animationType="slide" onRequestClose={() => { if (!starting) setCodePrompt(false); }}><Pressable className="flex-1 justify-end bg-black/30" onPress={() => { if (!starting) setCodePrompt(false); }}><KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}><Pressable className="rounded-t-[32px] bg-canvas px-6 pb-10 pt-5"><View className="self-center h-1 w-10 rounded-full bg-slate-300" /><View className="mt-6 flex-row items-center justify-between"><View className="flex-1 pr-4"><Text className="text-xl font-extrabold text-ink">Bài thi được bảo vệ</Text><Text className="mt-2 text-sm leading-5 text-muted">Nhập mật khẩu hoặc PIN do giáo viên cung cấp.</Text></View><Pressable accessibilityLabel="Đóng" onPress={() => setCodePrompt(false)} className="size-11 items-center justify-center rounded-full bg-white"><Feather name="x" size={20} color={colors.ink} /></Pressable></View><View className="mt-6 flex-row items-center rounded-3xl bg-white px-4 shadow-sm"><Feather name="lock" size={18} color={colors.muted} /><TextInput autoFocus value={accessCode} onChangeText={(value) => { setAccessCode(value); setError(""); }} secureTextEntry={!showCode} autoCapitalize="none" autoCorrect={false} placeholder="Tối thiểu 4 ký tự" placeholderTextColor={colors.subtle} className="h-14 flex-1 px-3 text-base text-ink" /><Pressable accessibilityLabel={showCode ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onPress={() => setShowCode((value) => !value)} className="size-11 items-center justify-center"><Feather name={showCode ? "eye-off" : "eye"} size={19} color={colors.muted} /></Pressable></View>{error ? <Text accessibilityRole="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</Text> : null}<AppButton className="mt-5" label="Xác nhận và bắt đầu" loading={starting} disabled={accessCode.trim().length < 4} onPress={() => void start(accessCode.trim())} /></Pressable></KeyboardAvoidingView></Pressable></Modal></Screen>;
}

function ExamAttemptScreen({ accessToken, attemptId, onExit }: { accessToken: string; attemptId: string; onExit: () => void }) {
  const insets = useSafeAreaInsets();
  const [attempt, setAttempt] = useState<ExamAttemptDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, ExamAnswer>>({});
  const answersRef = useRef<Record<string, ExamAnswer>>({});
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const autoSubmitted = useRef(false);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());

  function load() {
    setLoading(true); setError("");
    void learningApi.getExamAttempt(accessToken, attemptId).then((loaded) => { setAttempt(loaded); const mapped = Object.fromEntries(loaded.answers.map((answer) => [answer.questionId, answer])); answersRef.current = mapped; setAnswers(mapped); const expiresAt = loaded.expiresAt ? new Date(loaded.expiresAt).getTime() : new Date(loaded.startedAt).getTime() + loaded.exam.settings.durationMinutes * 60_000; setSecondsLeft(Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))); }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Không thể tải bài làm")).finally(() => setLoading(false));
  }
  useEffect(load, [accessToken, attemptId]);
  const questions = useMemo(() => attempt ? [...attempt.exam.questions].sort((a, b) => a.order - b.order) : [], [attempt]);
  const current = questions[index];

  useEffect(() => {
    if (!attempt || attempt.status !== "IN_PROGRESS") return;
    const timer = setInterval(() => {
      const expiresAt = attempt.expiresAt ? new Date(attempt.expiresAt).getTime() : new Date(attempt.startedAt).getTime() + attempt.exam.settings.durationMinutes * 60_000;
      const next = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)); setSecondsLeft(next);
      if (next === 0 && !autoSubmitted.current) { autoSubmitted.current = true; setSubmitting(true); void saveQueue.current.then(() => learningApi.submitExam(accessToken, attemptId, Object.values(answersRef.current))).then((submitted) => setAttempt((value) => value ? { ...value, ...submitted } : value)).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Không thể tự động nộp bài")).finally(() => setSubmitting(false)); }
    }, 1000);
    return () => clearInterval(timer);
  }, [accessToken, attempt, attemptId]);

  function answerFor(questionId: string): ExamAnswer { return answersRef.current[questionId] ?? { questionId, selectedOptionIds: [], essayText: "", flagged: false }; }
  function setAnswer(answer: ExamAnswer, persist = true) { const next = { ...answersRef.current, [answer.questionId]: answer }; answersRef.current = next; setAnswers(next); if (!persist) return; setSyncing(true); saveQueue.current = saveQueue.current.then(() => learningApi.saveExamAnswer(accessToken, attemptId, answer)).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Không thể lưu câu trả lời")).finally(() => setSyncing(false)); }
  function selectOption(question: ExamQuestion, optionId: string) { const answer = answerFor(question.questionId); const multiple = question.question?.type === "MULTIPLE_CHOICE"; const selectedOptionIds = multiple ? answer.selectedOptionIds.includes(optionId) ? answer.selectedOptionIds.filter((id) => id !== optionId) : [...answer.selectedOptionIds, optionId] : [optionId]; setAnswer({ ...answer, selectedOptionIds }); }
  async function finish() { setSubmitting(true); setError(""); try { await saveQueue.current; const submitted = await learningApi.submitExam(accessToken, attemptId, Object.values(answersRef.current)); setAttempt((value) => value ? { ...value, ...submitted } : value); } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể nộp bài"); } finally { setSubmitting(false); } }
  function confirmFinish() { const completed = Object.values(answersRef.current).filter((item) => item.selectedOptionIds.length > 0 || item.essayText.trim()).length; const remaining = Math.max(0, questions.length - completed); Alert.alert("Nộp bài trước thời hạn?", remaining ? `Bạn còn ${remaining} câu chưa trả lời. Bài đã nộp sẽ không thể chỉnh sửa.` : "Bạn đã trả lời tất cả câu hỏi. Bài đã nộp sẽ không thể chỉnh sửa.", [{ text: "Tiếp tục làm", style: "cancel" }, { text: "Nộp bài", style: "destructive", onPress: () => void finish() }]); }

  if (loading) return <Screen><ScreenState loading /></Screen>;
  if (!attempt) return <Screen className="px-5 pt-5"><ScreenState icon="wifi-off" title="Không thể mở bài làm" message={error} onRetry={load} /></Screen>;
  if (attempt.status === "SUBMITTED") return <Screen scrollable className="pb-12 pt-4"><BackButton label="Danh sách bài thi" onPress={onExit} /><AppHeader eyebrow="Đã nộp bài" title={attempt.exam.title} /><AppCard className="mt-8 items-center p-7"><View className="size-16 items-center justify-center rounded-full bg-emerald-50"><Feather name="check" size={30} color="#047857" /></View><Text className="mt-5 text-2xl font-extrabold text-ink">Hoàn thành</Text>{attempt.score === null ? <Text className="mt-3 text-center text-sm leading-6 text-muted">Giáo viên chưa bật hiển thị điểm ngay. Kết quả sẽ xuất hiện khi được công bố.</Text> : <><Text className="mt-4 text-4xl font-extrabold text-brand-700">{formatScore(attempt.score)}/{formatScore(attempt.exam.totalPoints)}</Text><Text className="mt-2 text-sm text-muted">{attempt.correctCount ?? 0}/{attempt.exam.questions.length} câu đúng</Text></>}{attempt.examCode ? <Text className="mt-4 rounded-full bg-slate-50 px-4 py-2 text-xs font-bold text-muted">Mã đề {attempt.examCode}</Text> : null}</AppCard><AppButton className="mt-6" label="Quay lại danh sách" onPress={onExit} /></Screen>;
  if (!current || !current.question) return <Screen className="px-5 pt-5"><ScreenState icon="alert-circle" title="Bài thi chưa có câu hỏi hợp lệ" message={error || "Vui lòng liên hệ giáo viên."} onRetry={load} /></Screen>;

  const answer = answers[current.questionId] ?? answerFor(current.questionId);
  const answeredCount = Object.values(answers).filter((item) => item.selectedOptionIds.length > 0 || item.essayText.trim()).length;
  return <Screen><View className="border-b border-slate-100 bg-white px-5 pb-4 pt-3 shadow-sm"><View className="flex-row items-center justify-between gap-3"><Pressable accessibilityLabel="Thoát bài thi" onPress={() => Alert.alert("Thoát bài thi?", "Câu trả lời đã chọn được lưu tự động.", [{ text: "Ở lại", style: "cancel" }, { text: "Thoát", onPress: onExit }])} className="size-11 items-center justify-center rounded-full bg-slate-50"><Feather name="x" size={20} color={colors.ink} /></Pressable><View className="items-center"><Text className="text-xs font-semibold text-muted">Câu {index + 1}/{questions.length}</Text><Text className="mt-1 text-xs font-bold text-brand-700">{answeredCount} câu đã làm</Text></View><View className={`min-w-24 rounded-2xl px-3 py-2 ${secondsLeft < 300 ? "bg-red-50" : "bg-blue-50"}`}><Text className={`text-center text-base font-extrabold ${secondsLeft < 300 ? "text-red-700" : "text-brand-700"}`}>{formatCountdown(secondsLeft)}</Text></View></View><View className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><View className="h-full rounded-full bg-brand-500" style={{ width: `${((index + 1) / questions.length) * 100}%` }} /></View></View><ScrollView className="flex-1" contentContainerClassName="px-5 pb-8 pt-5" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{error ? <Text accessibilityRole="alert" className="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</Text> : null}<View className="mb-4 flex-row items-center justify-between"><Text className="text-xs font-bold uppercase tracking-wider text-subtle">{current.points} điểm</Text><Text className="text-xs font-semibold text-muted">{syncing ? "Đang lưu..." : "Đã lưu tự động"}</Text></View>{current.question.imageEnabled && current.question.imageUrl ? <QuestionImageViewer source={current.question.imageUrl} onReload={load} /> : <AppCard className="p-6"><Text className="text-lg font-bold leading-8 text-ink">{current.question.content}</Text></AppCard>}{current.question.type === "ESSAY" ? <View className="mt-5"><Text className="mb-2 text-sm font-bold text-ink">Câu trả lời</Text><TextInput multiline textAlignVertical="top" value={answer.essayText} onChangeText={(essayText) => setAnswer({ ...answer, essayText }, false)} onBlur={() => setAnswer(answerFor(current.questionId))} placeholder="Nhập câu trả lời của bạn..." placeholderTextColor={colors.subtle} className="min-h-44 rounded-3xl bg-white p-5 text-base leading-7 text-ink shadow-sm" /></View> : <View className="mt-5 gap-3">{current.question.options.map((option) => { const selected = answer.selectedOptionIds.includes(option.id); return <Pressable key={option.id} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={() => selectOption(current, option.id)} className={`min-h-16 flex-row items-center rounded-3xl border p-4 ${selected ? "border-brand-500 bg-blue-50" : "border-slate-100 bg-white"}`}><View className={`size-10 items-center justify-center rounded-full ${selected ? "bg-brand-600" : "bg-slate-50"}`}><Text className={`font-extrabold ${selected ? "text-white" : "text-muted"}`}>{option.label}</Text></View><Text className="ml-3 flex-1 text-base leading-6 text-ink">{option.text}</Text>{selected ? <Feather name="check-circle" size={20} color={colors.brand[600]} /> : null}</Pressable>; })}</View>}<Pressable onPress={() => setAnswer({ ...answerFor(current.questionId), flagged: !answer.flagged })} className="mt-5 min-h-12 flex-row items-center justify-center gap-2 rounded-2xl bg-orange-50"><Feather name="flag" size={17} color="#c2410c" /><Text className="text-sm font-bold text-orange-700">{answer.flagged ? "Đã đánh dấu xem lại" : "Đánh dấu để xem lại"}</Text></Pressable><View className="mt-6 flex-row flex-wrap gap-2">{questions.map((question, questionIndex) => { const saved = answers[question.questionId]; const done = Boolean(saved?.selectedOptionIds.length || saved?.essayText.trim()); return <Pressable key={question.questionId} accessibilityLabel={`Đi đến câu ${questionIndex + 1}`} onPress={() => setIndex(questionIndex)} className={`size-11 items-center justify-center rounded-full ${questionIndex === index ? "bg-brand-600" : done ? "bg-emerald-50" : "bg-white"}`}><Text className={`text-sm font-bold ${questionIndex === index ? "text-white" : done ? "text-emerald-700" : "text-muted"}`}>{questionIndex + 1}</Text></Pressable>; })}</View></ScrollView><View className="border-t border-slate-100 bg-white px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 20) }}><View className="flex-row gap-3"><AppButton fullWidth={false} className="flex-1" variant="secondary" label="Câu trước" disabled={index === 0 || submitting} onPress={() => setIndex((value) => Math.max(0, value - 1))} /><AppButton fullWidth={false} className="flex-1" variant="secondary" label="Câu tiếp" disabled={index === questions.length - 1 || submitting} onPress={() => setIndex((value) => Math.min(questions.length - 1, value + 1))} /></View><AppButton className="mt-3" label="Nộp bài trước thời hạn" loading={submitting} disabled={syncing} onPress={confirmFinish} /></View></Screen>;
}

function QuestionImageViewer({ source, onReload }: { source: string; onReload: () => void }) {
  const { width } = useWindowDimensions(); const [zoom, setZoom] = useState(1); const [failed, setFailed] = useState(false); const viewportWidth = Math.max(280, width - 40); const imageWidth = viewportWidth * zoom; const imageHeight = 360 * zoom;
  useEffect(() => setFailed(false), [source]);
  return <AppCard className="overflow-hidden p-0"><View className="flex-row items-center justify-between border-b border-slate-100 px-4 py-3"><Text className="text-xs font-bold text-muted">Câu hỏi dạng ảnh · {Math.round(zoom * 100)}%</Text><View className="flex-row gap-2"><ZoomButton icon="minus" label="Thu nhỏ" disabled={zoom <= 1} onPress={() => setZoom((value) => Math.max(1, value - 0.25))} /><ZoomButton icon="plus" label="Phóng to" disabled={zoom >= 2.5} onPress={() => setZoom((value) => Math.min(2.5, value + 0.25))} /></View></View>{failed ? <View className="items-center p-7"><Feather name="image" size={28} color={colors.subtle} /><Text className="mt-3 text-center text-sm text-muted">Ảnh đã hết hạn hoặc chưa tải được.</Text><AppButton className="mt-4" variant="secondary" label="Tải lại ảnh" onPress={onReload} /></View> : <View style={{ height: Math.min(520, imageHeight), width: viewportWidth }}><ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator><ScrollView nestedScrollEnabled showsVerticalScrollIndicator contentContainerStyle={{ width: imageWidth, height: imageHeight }}><Image source={{ uri: source }} accessibilityLabel="Nội dung câu hỏi" resizeMode="contain" onError={() => setFailed(true)} style={{ width: imageWidth, height: imageHeight }} /></ScrollView></ScrollView></View>}</AppCard>;
}

function ZoomButton({ icon, label, disabled, onPress }: { icon: "plus" | "minus"; label: string; disabled: boolean; onPress: () => void }) { return <Pressable accessibilityLabel={label} disabled={disabled} onPress={onPress} className={`size-11 items-center justify-center rounded-full bg-slate-50 ${disabled ? "opacity-40" : ""}`}><Feather name={icon} size={18} color={colors.ink} /></Pressable>; }
function BackButton({ label, onPress }: { label: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} className="mb-5 min-h-11 flex-row items-center self-start rounded-full bg-white px-4"><Feather name="arrow-left" size={17} color={colors.ink} /><Text className="ml-2 text-sm font-bold text-ink">{label}</Text></Pressable>; }
function Meta({ icon, text }: { icon: keyof typeof Feather.glyphMap; text: string }) { return <View className="flex-row items-center gap-2"><Feather name={icon} size={16} color={colors.muted} /><Text className="text-sm text-muted">{text}</Text></View>; }
function teacherStatus(exam: Exam) { return exam.published ? (exam.status === "ONGOING" ? "Đang diễn ra" : "Đã xuất bản") : "Bản nháp"; }
function studentStatus(exam: Exam) { return ({ UPCOMING: "Sắp mở", AVAILABLE: "Có thể làm", IN_PROGRESS: "Đang làm", SUBMITTED: "Đã nộp", ENDED: "Đã kết thúc" } as const)[exam.studentStatus ?? "UPCOMING"]; }
function formatDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? "Chưa đặt lịch" : new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(date); }
function formatDateTime(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? "Chưa đặt lịch" : new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(date); }
function formatScore(value: number) { return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(value); }
function formatCountdown(seconds: number) { const minutes = Math.floor(seconds / 60).toString().padStart(2, "0"); return `${minutes}:${Math.max(0, seconds % 60).toString().padStart(2, "0")}`; }
