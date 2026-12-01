import {
  canStartStudentExam,
  canResumeAttempt,
  restoreExamAnswers,
  normalizeExamQuestion,
  examResultSummary,
} from "../exam-view";
import { ExamAnswerSync } from "../exam-answer-sync";
import { normalizeSearchKeyword } from "@/lib/search-keyword";
import { useStudentAccess } from "@/features/student/components/StudentAccess";
import { Alert } from "@/lib/alert";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppTextField } from "@/components/ui/AppTextField";
import { Chips } from "@/features/student/components/StudentUI";
import { BackButton as BackPill } from "@/components/ui/BackButton";
import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import {
  AppText as Text,
  AppTextInput as TextInput,
} from "@/components/ui/Typography";
import { DashedDivider } from "@/components/ui/DashedDivider";
import { ScreenState } from "@/components/ui/ScreenState";
import { useAuth } from "@/features/auth/context/AuthContext";
import { learningApi } from "@/features/learning/api/learning-api";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import {
  readExamDraft,
  writeExamDraft,
  clearExamDraft,
} from "@/lib/exam-draft";
import type {
  Exam,
  ExamAnswer,
  ExamAttemptDetail,
  ExamQuestion,
} from "@/types/learning";

export function ExamsScreen({
  onExamModeChange,
  onAnalysis,
  initialExamId,
  onDeepLinkHandled,
  initialAttemptId,
  onBack,
  onClose,
}: {
  onExamModeChange?: (active: boolean) => void;
  onAnalysis?: (id: string) => void;
  initialExamId?: string | null;
  onDeepLinkHandled?: () => void;
  initialAttemptId?: string;
  onBack?: () => void;
  /** Leaves the exam list itself (the list has no other way back). */
  onClose?: () => void;
}) {
  const { user, accessToken } = useAuth();
  const state = useAsyncData(
    () =>
      accessToken ? learningApi.getExams(accessToken) : Promise.resolve([]),
    [accessToken],
  );
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(
    initialAttemptId ?? null,
  );
  const [entryError, setEntryError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const filteredExams =
    state.data?.filter(
      (item) =>
        normalizeSearchKeyword(
          item.title,
          item.subjectName,
          item.className,
        ).includes(normalizeSearchKeyword(query)) &&
        (filter === "all" || item.studentStatus === filter),
    ) ?? [];
  const teacher = user?.role === "TEACHER";
  const deepLinkHandledRef = useRef(onDeepLinkHandled);
  deepLinkHandledRef.current = onDeepLinkHandled;

  useEffect(() => {
    if (!initialExamId || !accessToken) return;
    let live = true;
    setEntryError("");
    void learningApi
      .getExam(accessToken, initialExamId)
      .then((exam) => {
        if (live) setSelectedExam(exam);
      })
      .catch((error) => {
        if (live)
          setEntryError(
            error instanceof Error ? error.message : "Không thể tải bài thi",
          );
      })
      .finally(() => {
        if (live) deepLinkHandledRef.current?.();
      });
    return () => {
      live = false;
    };
  }, [initialExamId, accessToken]);
  useEffect(() => {
    onExamModeChange?.(Boolean(attemptId));
    return () => onExamModeChange?.(false);
  }, [attemptId, onExamModeChange]);

  if (accessToken && attemptId)
    return (
      <ExamAttemptScreen
        key={attemptId}
        accessToken={accessToken}
        attemptId={attemptId}
        onAnalysis={onAnalysis}
        onExit={() => {
          if (onBack) {
            onBack();
            return;
          }
          setAttemptId(null);
          setSelectedExam(null);
          void state.reload();
        }}
      />
    );
  if (accessToken && selectedExam && user?.role === "STUDENT")
    return (
      <StudentExamDetail
        accessToken={accessToken}
        initialExam={selectedExam}
        onBack={() => {
          if (onBack) onBack();
          else setSelectedExam(null);
        }}
        onOpenAttempt={setAttemptId}
      />
    );

  return (
    <Screen scrollable className="pb-32 pt-4">
      {onClose ? <BackPill onPress={onClose} className="mb-4" /> : null}
      <AppHeader
        eyebrow={teacher ? "Soạn, xuất bản và theo dõi" : "Bài thi và kết quả"}
        title={teacher ? "Bài kiểm tra" : "Bài thi của bạn"}
      />
      <View className="mt-5 gap-3">
        <AppTextField
          label="Tìm bài thi"
          value={query}
          onChangeText={setQuery}
          icon="search"
        />
        {user?.role === "STUDENT" ? (
          <Chips
            label="Trạng thái"
            value={filter}
            onChange={setFilter}
            items={[
              { id: "all", label: "Tất cả" },
              { id: "AVAILABLE", label: "Có thể làm" },
              { id: "IN_PROGRESS", label: "Đang làm" },
              { id: "SUBMITTED", label: "Đã nộp" },
              { id: "UPCOMING", label: "Sắp mở" },
              { id: "ENDED", label: "Kết thúc" },
            ]}
          />
        ) : null}
      </View>
      <View className="mt-6">
        {entryError ? (
          <ScreenState
            title="Không thể mở bài thi"
            message={entryError}
            onRetry={onBack}
          />
        ) : null}
        {state.isLoading ? (
          <ScreenState loading />
        ) : state.error ? (
          <ScreenState
            icon="wifi-off"
            title="Không thể tải bài thi"
            message={state.error}
            onRetry={() => void state.reload()}
          />
        ) : filteredExams.length ? (
          <View className="gap-3">
            {filteredExams.map((exam, index) => (
              <ExamCard
                key={exam.id}
                exam={exam}
                index={index}
                teacher={teacher}
                onPress={
                  user?.role === "STUDENT"
                    ? () => setSelectedExam(exam)
                    : undefined
                }
              />
            ))}
          </View>
        ) : (
          <ScreenState
            icon="clipboard"
            title="Chưa có bài thi"
            message={
              teacher
                ? "Bài thi bạn tạo sẽ xuất hiện tại đây."
                : "Bạn chưa có bài thi nào cần thực hiện."
            }
          />
        )}
      </View>
    </Screen>
  );
}

export function ExamCard({
  exam,
  index,
  teacher,
  onPress,
}: {
  exam: Exam;
  index: number;
  teacher: boolean;
  onPress?: () => void;
}) {
  const status = teacher ? teacherStatus(exam) : studentStatus(exam);
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? "button" : undefined}
    >
      <AppCard className="overflow-hidden p-4">
        <View
          className={`absolute left-0 top-4 h-12 w-1 rounded-r-full ${["bg-brand-400", "bg-orange-400", "bg-emerald-400"][index % 3]}`}
        />
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1">
            <Text variant="label" className="font-semibold text-subtle">
              {exam.subjectName} · {exam.className}
            </Text>
            <Text variant="heading" className="mt-1.5 font-extrabold text-ink">
              {exam.title}
            </Text>
          </View>
          <View className="rounded-full bg-slate-50 px-3 py-1.5">
            <Text variant="caption" className="font-bold text-muted">{status}</Text>
          </View>
        </View>
        <DashedDivider />
        <View className="mt-2 flex-row flex-wrap gap-x-5 gap-y-2">
          <Meta icon="clock" text={`${exam.settings.durationMinutes} phút`} />
          <Meta icon="award" text={`${exam.totalPoints} điểm`} />
          <Meta icon="calendar" text={formatDate(exam.settings.startsAt)} />
          {exam.requiresAccessCode ? (
            <Meta icon="lock" text="Có mã bảo vệ" />
          ) : null}
        </View>
        {onPress ? (
          <View className="mt-3 flex-row items-center justify-end gap-1">
            <Text variant="label" className="font-bold text-brand-700">Mở bài thi</Text>
            <Icon name="chevron-right" size={16} color={colors.brand[700]} />
          </View>
        ) : null}
      </AppCard>
    </Pressable>
  );
}

function StudentExamDetail({
  accessToken,
  initialExam,
  onBack,
  onOpenAttempt,
}: {
  accessToken: string;
  initialExam: Exam;
  onBack: () => void;
  onOpenAttempt: (id: string) => void;
}) {
  const access = useStudentAccess();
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
    learningApi
      .getExam(accessToken, initialExam.id)
      .then((value) => {
        if (active) setExam(value);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : "Không thể tải bài thi",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, initialExam.id]);

  async function start(code?: string) {
    if (
      starting ||
      loading ||
      !canStartStudentExam(exam) ||
      !access.can("learning.submit")
    )
      return;
    if (exam.requiresAccessCode && code === undefined) {
      setCodePrompt(true);
      return;
    }
    setStarting(true);
    setError("");
    try {
      const attempt = await learningApi.startExam(accessToken, exam.id, code);
      setCodePrompt(false);
      onOpenAttempt(attempt.id);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Không thể bắt đầu bài thi",
      );
    } finally {
      setStarting(false);
    }
  }

  const status = exam.studentStatus ?? "UPCOMING";
  const currentAttempt = exam.currentAttempt;
  const canStart =
    !loading &&
    !error &&
    access.can("learning.submit") &&
    canStartStudentExam(exam);
  return (
    <Screen
      scrollable
      className="pb-32 pt-4"
      scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}
    >
      <BackButton label="Danh sách bài thi" onPress={onBack} />
      <AppHeader
        eyebrow={`${exam.subjectName} · ${exam.className}`}
        title={exam.title}
      />
      {loading ? (
        <View className="mt-8">
          <ScreenState loading />
        </View>
      ) : null}
      {error ? (
        <Text
          accessibilityRole="alert"
          variant="label" className="mt-5 rounded-2xl bg-red-50 p-4 font-semibold text-red-700"
        >
          {error}
        </Text>
      ) : null}
      <AppCard className="mt-7 p-6">
        <Text variant="caption" className="font-bold uppercase tracking-wider text-brand-700">
          Thông tin bài thi
        </Text>
        <Text variant="label" className="font-normal mt-4 text-muted">
          {exam.description || "Giáo viên không cung cấp mô tả."}
        </Text>
        <DashedDivider />
        <View className="gap-3">
          <Meta
            icon="calendar"
            text={`Bắt đầu: ${formatDateTime(exam.settings.startsAt)}`}
          />
          <Meta
            icon="clock"
            text={`Thời lượng: ${exam.settings.durationMinutes} phút`}
          />
          <Meta
            icon="help-circle"
            text={`${exam.questions.length} câu · ${exam.totalPoints} điểm`}
          />
          <Meta
            icon="repeat"
            text={`Còn ${exam.attemptsRemaining ?? exam.settings.attemptsAllowed} lượt`}
          />
        </View>
      </AppCard>
      <View className="mt-6">
        {status === "IN_PROGRESS" && currentAttempt ? (
          <AppButton
            label={
              exam.canResume === false ? "Xem lượt làm bài" : "Tiếp tục làm bài"
            }
            onPress={() => onOpenAttempt(currentAttempt.id)}
          />
        ) : null}
        {status === "SUBMITTED" && currentAttempt ? (
          <AppButton
            label="Xem kết quả"
            variant="secondary"
            onPress={() => onOpenAttempt(currentAttempt.id)}
          />
        ) : null}
        {canStart ? (
          <AppButton
            className={status === "SUBMITTED" ? "mt-3" : ""}
            label={exam.attemptsUsed ? "Bắt đầu lượt mới" : "Bắt đầu làm bài"}
            loading={starting}
            onPress={() => void start()}
          />
        ) : null}
        {status === "UPCOMING" ? (
          <AppButton label="Chưa đến thời gian mở bài" disabled />
        ) : null}
        {status === "ENDED" ? (
          <AppButton label="Bài kiểm tra đã kết thúc" disabled />
        ) : null}
      </View>
      <Modal
        visible={codePrompt}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!starting) setCodePrompt(false);
        }}
      >
        <Pressable
          className="flex-1 justify-end bg-black/30"
          onPress={() => {
            if (!starting) setCodePrompt(false);
          }}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <Pressable className="rounded-t-[32px] bg-canvas px-6 pb-10 pt-5">
              <View className="self-center h-1 w-10 rounded-full bg-slate-300" />
              <View className="mt-6 flex-row items-center justify-between">
                <View className="flex-1 pr-4">
                  <Text variant="heading" className="font-extrabold text-ink">
                    Bài thi được bảo vệ
                  </Text>
                  <Text variant="label" className="font-normal mt-2 text-muted">
                    Nhập mật khẩu hoặc PIN do giáo viên cung cấp.
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Đóng"
                  onPress={() => setCodePrompt(false)}
                  className="size-11 items-center justify-center rounded-full bg-white"
                >
                  <Icon name="x" size={20} color={colors.ink} />
                </Pressable>
              </View>
              <View className="mt-6 flex-row items-center rounded-3xl bg-white px-4 shadow-sm">
                <Icon name="lock" size={18} color={colors.muted} />
                <TextInput
                  autoFocus
                  value={accessCode}
                  onChangeText={(value) => {
                    setAccessCode(value);
                    setError("");
                  }}
                  secureTextEntry={!showCode}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="Tối thiểu 4 ký tự"
                  placeholderTextColor={colors.subtle}
                  variant="body"
                  className="h-14 flex-1 px-3 text-ink"
                />
                <Pressable
                  accessibilityLabel={
                    showCode ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                  }
                  onPress={() => setShowCode((value) => !value)}
                  className="size-11 items-center justify-center"
                >
                  <Icon
                    name={showCode ? "eye-off" : "eye"}
                    size={19}
                    color={colors.muted}
                  />
                </Pressable>
              </View>
              {error ? (
                <Text
                  accessibilityRole="alert"
                  variant="label" className="mt-3 font-semibold text-red-700"
                >
                  {error}
                </Text>
              ) : null}
              <AppButton
                className="mt-5"
                label="Xác nhận và bắt đầu"
                loading={starting}
                disabled={accessCode.trim().length < 4}
                onPress={() => void start(accessCode.trim())}
              />
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </Screen>
  );
}

function ExamAttemptScreen({
  accessToken,
  attemptId,
  onExit,
  onAnalysis,
}: {
  accessToken: string;
  attemptId: string;
  onExit: () => void;
  onAnalysis?: (id: string) => void;
}) {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [attempt, setAttempt] = useState<ExamAttemptDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, ExamAnswer>>({});
  const answersRef = useRef<Record<string, ExamAnswer>>({});
  const access = useStudentAccess();
  const attemptRef = useRef<ExamAttemptDetail | null>(null);
  const mounted = useRef(true);
  const generation = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submitLock = useRef(false);
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const sync = useMemo(
    () =>
      new ExamAnswerSync(
        (answer) => learningApi.saveExamAnswer(accessToken, attemptId, answer),
        (value) => {
          if (mounted.current) setSyncing(value);
        },
        (cause) => {
          if (mounted.current)
            setError(
              cause instanceof Error
                ? cause.message
                : "Chưa đồng bộ được. Bản nháp vẫn được giữ trên thiết bị.",
            );
        },
      ),
    [accessToken, attemptId],
  );
  const questions = useMemo(
    () =>
      attempt
        ? attempt.exam.questions
            .map(normalizeExamQuestion)
            .sort((a, b) => a.order - b.order)
        : [],
    [attempt],
  );
  const deadline = attempt
    ? Date.parse(attempt.expiresAt ?? "") ||
      Date.parse(attempt.startedAt) +
        attempt.exam.settings.durationMinutes * 60_000
    : 0;
  const current = questions[index];
  const editable =
    Boolean(attempt && canResumeAttempt(attempt)) &&
    access.can("learning.submit") &&
    secondsLeft > 0 &&
    !submitting;

  function persistDraft(mapped: Record<string, ExamAnswer>) {
    if (!user) return;
    try {
      writeExamDraft(user.id, attemptId, Object.values(mapped));
    } catch {
      setError(
        "Không thể lưu bản nháp trên thiết bị. Hãy kiểm tra dung lượng lưu trữ.",
      );
    }
  }
  function flush() {
    if (
      !attemptRef.current ||
      !canResumeAttempt(attemptRef.current) ||
      !access.can("learning.submit")
    )
      return Promise.resolve();
    return sync.flush();
  }
  function setAnswer(answer: ExamAnswer) {
    if (
      !editable ||
      !questions.find((item) => item.questionId === answer.questionId)?.question
    )
      return;
    const sequenced = sync.enqueue(answer);
    const next = { ...answersRef.current, [answer.questionId]: sequenced };
    answersRef.current = next;
    setAnswers(next);
    setSyncing(true);
    persistDraft(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void flush();
    }, 500);
  }
  function answerFor(questionId: string): ExamAnswer {
    return (
      answersRef.current[questionId] ?? {
        questionId,
        selectedOptionIds: [],
        essayText: "",
        flagged: false,
      }
    );
  }
  function selectOption(question: ExamQuestion, optionId: string) {
    const answer = answerFor(question.questionId);
    const multiple = question.question?.type === "MULTIPLE_CHOICE";
    setAnswer({
      ...answer,
      selectedOptionIds: multiple
        ? answer.selectedOptionIds.includes(optionId)
          ? answer.selectedOptionIds.filter((id) => id !== optionId)
          : [...answer.selectedOptionIds, optionId]
        : [optionId],
    });
  }
  async function load() {
    const request = ++generation.current;
    setLoading(true);
    setError("");
    try {
      const loaded = await learningApi.getExamAttempt(accessToken, attemptId);
      if (!mounted.current || request !== generation.current) return;
      const validIds = new Set(
        loaded.exam.questions.map((question) => question.questionId),
      );
      const draft =
        canResumeAttempt(loaded) && user
          ? await readExamDraft(user.id, attemptId)
          : [];
      if (!mounted.current || request !== generation.current) return;
      const merged = restoreExamAnswers(loaded.answers, draft, validIds);
      sync.seed(Object.values(merged));
      attemptRef.current = loaded;
      answersRef.current = merged;
      setAnswers(merged);
      setAttempt(loaded);
      const expires = loaded.expiresAt
        ? Date.parse(loaded.expiresAt)
        : Date.parse(loaded.startedAt) +
          loaded.exam.settings.durationMinutes * 60_000;
      setSecondsLeft(Math.max(0, Math.ceil((expires - Date.now()) / 1000)));
      if (loaded.status === "SUBMITTED" && user)
        clearExamDraft(user.id, attemptId);
      if (
        draft.length &&
        canResumeAttempt(loaded) &&
        expires > Date.now() &&
        access.can("learning.submit")
      ) {
        draft.forEach((answer) => {
          if (merged[answer.questionId] === answer) sync.remember(answer);
        });
        void flush();
      }
    } catch (cause) {
      if (!mounted.current || request !== generation.current) return;
      setError(
        cause instanceof Error ? cause.message : "Không thể tải bài làm.",
      );
    } finally {
      if (mounted.current && request === generation.current) setLoading(false);
    }
  }
  useEffect(() => {
    mounted.current = true;
    sync.activate();
    void load();
    return () => {
      mounted.current = false;
      generation.current += 1;
      sync.dispose();
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [sync]);
  async function finish() {
    if (
      submitLock.current ||
      !attemptRef.current ||
      !canResumeAttempt(attemptRef.current) ||
      !access.can("learning.submit")
    )
      return;
    submitLock.current = true;
    const request = generation.current;
    setSubmitting(true);
    setError("");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    try {
      await flush();
      if (!mounted.current || request !== generation.current) return;
      const submitted = await learningApi.submitExam(
        accessToken,
        attemptId,
        Object.values(answersRef.current),
      );
      sync.seal();
      attemptRef.current = { ...attemptRef.current!, ...submitted };
      const refreshed = await learningApi
        .getExamAttempt(accessToken, attemptId)
        .catch(() => null);
      setAttempt(
        (value) => refreshed ?? (value ? { ...value, ...submitted } : value),
      );
      setSyncing(false);
      if (user) clearExamDraft(user.id, attemptId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Chưa nộp được bài. Dữ liệu vẫn được giữ, vui lòng thử lại.",
      );
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }
  useEffect(() => {
    if (
      !attempt ||
      !canResumeAttempt(attempt) ||
      !access.can("learning.submit")
    )
      return;
    let lastRetry = 0;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (!left && !submitLock.current && Date.now() - lastRetry > 5000) {
        lastRetry = Date.now();
        void finish();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        tick();
        void flush();
      }
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [
    deadline,
    attempt?.status,
    attempt?.canResume,
    attempt?.reviewRequired,
    accessToken,
    access.permissions.join(","),
  ]);
  function exit() {
    if (!attempt || !canResumeAttempt(attempt)) {
      onExit();
      return;
    }
    Alert.alert(
      "Thoát bài thi?",
      "Bản nháp được giữ trên thiết bị và các đáp án đã đồng bộ được lưu trên máy chủ. Thời gian bài thi vẫn tiếp tục.",
      [
        { text: "Ở lại", style: "cancel" },
        {
          text: "Thoát",
          onPress: () => {
            void flush();
            onExit();
          },
        },
      ],
    );
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      exit();
      return true;
    });
    return () => listener.remove();
  }, [attempt?.status, onExit]);
  function confirmFinish() {
    const done = Object.values(answersRef.current).filter(
      (answer) => answer.selectedOptionIds.length || answer.essayText.trim(),
    ).length;
    Alert.alert(
      "Nộp bài?",
      `Bạn đã trả lời ${done}/${questions.length} câu. Bài đã nộp không thể chỉnh sửa.`,
      [
        { text: "Làm tiếp", style: "cancel" },
        { text: "Nộp bài", onPress: () => void finish() },
      ],
    );
  }

  if (loading)
    return (
      <Screen>
        <ScreenState loading />
      </Screen>
    );
  if (!attempt)
    return (
      <Screen className="px-5 pt-5">
        <BackButton label="Quay lại" onPress={onExit} />
        <ScreenState
          title="Không thể mở bài làm"
          message={error}
          onRetry={() => void load()}
        />
      </Screen>
    );
  const result = examResultSummary(attempt);
  if (attempt.status === "SUBMITTED")
    return (
      <Screen scrollable className="pb-32 pt-4">
        <BackButton label="Quay lại" onPress={onExit} />
        <AppHeader eyebrow="Đã nộp bài" title={attempt.exam.title} />
        <AppCard className="mt-7 p-6">
          <Text variant="title" className="font-extrabold text-brand-700">
            {result.pendingGrading
              ? "Đang chờ chấm tự luận"
              : result.score == null
                ? "Chưa công bố điểm"
                : `${formatScore(result.score)}/${formatScore(result.maxScore ?? attempt.exam.totalPoints)}`}
          </Text>
          <Text variant="label" className="font-normal mt-3 text-muted">
            {attempt.correctCount == null
              ? "Chưa có số câu đúng."
              : `${attempt.correctCount}/${result.autoScoredQuestions} câu trắc nghiệm đúng.`}{" "}
            {questions.some((item) => item.question?.type === "ESSAY")
              ? "Câu tự luận được giáo viên chấm riêng."
              : ""}
          </Text>
          <Text variant="caption" className="mt-3 text-muted">
            {formatDateTime(attempt.submittedAt ?? attempt.startedAt)} ·{" "}
            {attempt.durationSeconds ?? "—"} giây
            {attempt.examCode ? ` · Mã đề ${attempt.examCode}` : ""}
          </Text>
          <Text variant="label" className="font-normal mt-3 text-muted">
            {attempt.officialResultPublished
              ? "Kết quả đã công bố"
              : "Kết quả làm bài · chưa phải điểm chính thức trong sổ"}
          </Text>
          {attempt.questionRecoveryApplied ? (
            <Text variant="label" className="font-normal mt-3 text-muted">
              Giáo viên đã xử lý câu hỏi lỗi và chấm lại; câu được cho điểm hoặc
              loại khỏi đề không tính vào số câu trả lời đúng.
            </Text>
          ) : null}
          {attempt.passed != null ? (
            <Text variant="label" className="mt-3 font-bold text-brand-700">
              {attempt.passed ? "Đạt" : "Chưa đạt"} theo ngưỡng{" "}
              {attempt.exam.settings.passingScore} điểm.
            </Text>
          ) : null}
          {attempt.essayFeedback?.map((item) => (
            <Text key={item.questionId} variant="label" className="font-normal mt-3 text-muted">
              Câu{" "}
              {questions.findIndex(
                (question) => question.questionId === item.questionId,
              ) + 1}
              : {item.feedback}
            </Text>
          ))}
          {attempt.teacherReview?.status === "PUBLISHED" ? (
            <Text variant="label" className="font-normal mt-4 text-ink">
              Nhận xét giáo viên: {attempt.teacherReview.comment}
            </Text>
          ) : null}
        </AppCard>
        {onAnalysis ? (
          <AppButton
            className="mt-5"
            label="Phân tích và ôn tập bài này"
            onPress={() => onAnalysis(attempt.id)}
          />
        ) : null}
        <View className="mt-6 gap-4">
          {questions.map((question, i) => {
            const answer = attempt.answers.find(
              (item) => item.questionId === question.questionId,
            );
            return (
              <AppCard key={question.questionId} className="p-5">
                <Text variant="caption" className="font-bold text-brand-700">
                  Câu {i + 1} · {question.points} điểm
                </Text>
                <Text variant="body" className="mt-2 font-bold text-ink">
                  {question.question?.content}
                </Text>
                {question.question?.imageEnabled &&
                question.question.imageUrl ? (
                  <QuestionImageViewer
                    source={question.question.imageUrl}
                    onReload={() => void load()}
                  />
                ) : null}
                {question.question?.type === "ESSAY" ? (
                  <Text variant="label" className="font-normal mt-3 text-muted">
                    {answer?.essayText || "Chưa trả lời"}
                  </Text>
                ) : (
                  question.question?.options.map((option) => (
                    <Text
                      key={option.id}
                      variant="label" className={`mt-3 ${answer?.selectedOptionIds.includes(option.id) ? "font-bold text-brand-700" : "text-muted"}`}
                    >
                      {option.label}. {option.text}
                      {answer?.selectedOptionIds.includes(option.id)
                        ? " ← Bạn chọn"
                        : ""}
                      {question.question?.correctOptionIds?.includes(option.id)
                        ? " ✓ Đáp án"
                        : ""}
                    </Text>
                  ))
                )}
              </AppCard>
            );
          })}
        </View>
      </Screen>
    );
  if (!current)
    return (
      <Screen>
        <ScreenState
          title="Chưa có câu hỏi hợp lệ"
          onRetry={() => void load()}
        />
        <AppButton label="Quay lại" onPress={exit} />
      </Screen>
    );
  const answer = answers[current.questionId] ?? answerFor(current.questionId);
  const answeredCount = Object.values(answers).filter(
    (item) => item.selectedOptionIds.length || item.essayText.trim(),
  ).length;
  return (
    <Screen>
      <View className="bg-white px-5 pb-4 pt-3">
        <View className="flex-row items-center justify-between">
          <Pressable
            accessibilityLabel="Thoát bài thi"
            onPress={exit}
            className="size-11 items-center justify-center rounded-full bg-slate-50"
          >
            <Icon name="x" size={20} color={colors.ink} />
          </Pressable>
          <Text variant="label" className="font-bold text-ink">
            Câu {index + 1}/{questions.length}
          </Text>
          <Text
            variant="body" className={`rounded-2xl px-4 py-3 font-extrabold ${secondsLeft < 300 ? "bg-red-50 text-red-700" : "bg-brand-50 text-brand-700"}`}
          >
            {formatCountdown(secondsLeft)}
          </Text>
        </View>
        <Text variant="caption" className="mt-3 text-muted">
          {answeredCount} câu đã làm ·{" "}
          {syncing
            ? "Chưa đồng bộ hết; bản nháp được giữ trên thiết bị"
            : "Đã đồng bộ"}
        </Text>
      </View>
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-5 pb-8 pt-5"
        keyboardShouldPersistTaps="handled"
      >
        {error ? (
          <Text
            accessibilityRole="alert"
            variant="label" className="font-normal rounded-2xl bg-red-50 p-4 text-red-700"
          >
            {error}
          </Text>
        ) : null}
        {!canResumeAttempt(attempt) || !access.can("learning.submit") ? (
          <Text variant="label" className="font-normal rounded-2xl bg-amber-50 p-4 text-amber-900">
            {attempt.reviewRequired
              ? "Lượt làm bài đang chờ rà soát. Bạn chỉ có thể xem bài làm."
              : "Lượt làm bài này chỉ được xem, không thể sửa hoặc nộp bài."}
          </Text>
        ) : null}
        {!secondsLeft &&
        canResumeAttempt(attempt) &&
        access.can("learning.submit") ? (
          <Text variant="label" className="font-bold text-red-700">
            Hết thời gian. Đang thử nộp bài tự động.
          </Text>
        ) : null}
        {current.question?.imageEnabled && current.question.imageUrl ? (
          <QuestionImageViewer
            source={current.question.imageUrl}
            onReload={() => void load()}
          />
        ) : (
          <AppCard className="p-5">
            <Text variant="heading" className="font-bold text-ink">
              {current.question?.content ??
                "Câu hỏi không còn khả dụng. Liên hệ giáo viên để được xử lý."}
            </Text>
          </AppCard>
        )}
        {current.question?.type === "ESSAY" ? (
          <TextInput
            multiline
            editable={editable}
            textAlignVertical="top"
            value={answer.essayText}
            onChangeText={(essayText) => setAnswer({ ...answer, essayText })}
            onBlur={() => void flush()}
            placeholder="Nhập câu trả lời..."
            variant="body"
            className="min-h-44 rounded-3xl bg-white p-5 text-ink"
          />
        ) : (
          current.question?.options.map((option) => {
            const selected = answer.selectedOptionIds.includes(option.id);
            return (
              <Pressable
                key={option.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected, disabled: !editable }}
                disabled={!editable}
                onPress={() => selectOption(current, option.id)}
                className={`min-h-16 rounded-2xl border p-4 ${selected ? "border-brand-500 bg-brand-50" : "border-slate-100 bg-white"}`}
              >
                <Text variant="body" className="text-ink">
                  {option.label}. {option.text}
                  {selected ? " ✓" : ""}
                </Text>
              </Pressable>
            );
          })
        )}
        <AppButton
          label={answer.flagged ? "Bỏ đánh dấu" : "Đánh dấu để xem lại"}
          variant="secondary"
          disabled={!editable}
          onPress={() => setAnswer({ ...answer, flagged: !answer.flagged })}
        />
        <View className="flex-row flex-wrap gap-2">
          {questions.map((question, i) => (
            <Pressable
              key={question.questionId}
              accessibilityLabel={`Câu ${i + 1}${answers[question.questionId]?.flagged ? ", đánh dấu" : ""}`}
              onPress={() => setIndex(i)}
              className={`size-11 items-center justify-center rounded-full ${i === index ? "bg-brand-600" : answers[question.questionId]?.flagged ? "bg-orange-100" : answers[question.questionId]?.selectedOptionIds.length || answers[question.questionId]?.essayText ? "bg-emerald-100" : "bg-white"}`}
            >
              <Text
                variant="label"
                className={
                  i === index ? "font-bold text-white" : "font-bold text-ink"
                }
              >
                {i + 1}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View
        className="gap-3 bg-white px-5 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
      >
        <View className="flex-row gap-3">
          <AppButton
            fullWidth={false}
            className="flex-1"
            variant="secondary"
            label="Câu trước"
            disabled={index === 0}
            onPress={() => setIndex((value) => value - 1)}
          />
          <AppButton
            fullWidth={false}
            className="flex-1"
            variant="secondary"
            label="Câu tiếp"
            disabled={index === questions.length - 1}
            onPress={() => setIndex((value) => value + 1)}
          />
        </View>
        <AppButton
          label={secondsLeft ? "Nộp bài" : "Thử nộp lại"}
          loading={submitting}
          disabled={
            !canResumeAttempt(attempt) || !access.can("learning.submit")
          }
          onPress={secondsLeft ? confirmFinish : () => void finish()}
        />
      </View>
    </Screen>
  );
}

function QuestionImageViewer({
  source,
  onReload,
}: {
  source: string;
  onReload: () => void;
}) {
  const { width } = useWindowDimensions();
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);
  const viewportWidth = Math.max(280, width - 40);
  const imageWidth = viewportWidth * zoom;
  const imageHeight = 360 * zoom;
  useEffect(() => setFailed(false), [source]);
  return (
    <AppCard className="overflow-hidden p-0">
      <View className="flex-row items-center justify-between border-b border-slate-100 px-4 py-3">
        <Text variant="caption" className="font-bold text-muted">
          Câu hỏi dạng ảnh · {Math.round(zoom * 100)}%
        </Text>
        <View className="flex-row gap-2">
          <ZoomButton
            icon="minus"
            label="Thu nhỏ"
            disabled={zoom <= 1}
            onPress={() => setZoom((value) => Math.max(1, value - 0.25))}
          />
          <ZoomButton
            icon="plus"
            label="Phóng to"
            disabled={zoom >= 2.5}
            onPress={() => setZoom((value) => Math.min(2.5, value + 0.25))}
          />
        </View>
      </View>
      {failed ? (
        <View className="items-center p-7">
          <Icon name="image" size={28} color={colors.subtle} />
          <Text variant="label" className="font-normal mt-3 text-center text-muted">
            Ảnh đã hết hạn hoặc chưa tải được.
          </Text>
          <AppButton
            className="mt-4"
            variant="secondary"
            label="Tải lại ảnh"
            onPress={onReload}
          />
        </View>
      ) : (
        <View
          style={{ height: Math.min(520, imageHeight), width: viewportWidth }}
        >
          <ScrollView
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator
          >
            <ScrollView
              nestedScrollEnabled
              showsVerticalScrollIndicator
              contentContainerStyle={{ width: imageWidth, height: imageHeight }}
            >
              <Image
                source={{ uri: source }}
                accessibilityLabel="Nội dung câu hỏi"
                resizeMode="contain"
                onError={() => setFailed(true)}
                style={{ width: imageWidth, height: imageHeight }}
              />
            </ScrollView>
          </ScrollView>
        </View>
      )}
    </AppCard>
  );
}

function ZoomButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: "plus" | "minus";
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      className={`size-11 items-center justify-center rounded-full bg-slate-50 ${disabled ? "opacity-40" : ""}`}
    >
      <Icon name={icon} size={18} color={colors.ink} />
    </Pressable>
  );
}
function BackButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="mb-5 min-h-11 flex-row items-center self-start rounded-full bg-white px-4"
    >
      <Icon name="arrow-left" size={17} color={colors.ink} />
      <Text variant="label" className="ml-2 font-bold text-ink">{label}</Text>
    </Pressable>
  );
}
function Meta({
  icon,
  text,
}: {
  icon: IconName;
  text: string;
}) {
  return (
    <View className="flex-row items-center gap-2">
      <Icon name={icon} size={16} color={colors.muted} />
      <Text variant="label" className="font-normal text-muted">{text}</Text>
    </View>
  );
}
function teacherStatus(exam: Exam) {
  return exam.published
    ? exam.status === "ONGOING"
      ? "Đang diễn ra"
      : "Đã xuất bản"
    : "Bản nháp";
}
function studentStatus(exam: Exam) {
  return (
    {
      UPCOMING: "Sắp mở",
      AVAILABLE: "Có thể làm",
      IN_PROGRESS: "Đang làm",
      SUBMITTED: "Đã nộp",
      ENDED: "Đã kết thúc",
    } as const
  )[exam.studentStatus ?? "UPCOMING"];
}
function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Chưa đặt lịch"
    : new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
      }).format(date);
}
function formatDateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Chưa đặt lịch"
    : new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(date);
}
function formatScore(value: number) {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(
    value,
  );
}
function formatCountdown(seconds: number) {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${Math.max(0, seconds % 60)
    .toString()
    .padStart(2, "0")}`;
}
