import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";

import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import { Screen } from "@/components/layout/Screen";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { colors } from "@/theme/colors";
import { readLearningState, saveLearningState } from "@/lib/learning-storage";
import { Chips } from "@/features/student/components/StudentUI";
import { advanceFlashcardQueue } from "@/features/study-coach/flashcard-session";
interface StoredSession {
  attempts?: Record<string, number>;
  ids: string[];
  total: number;
  reviewed: number;
  eventId: string;
  mode: "DUE" | "ALL";
  pending: PendingReview | null;
}
import type { StudyCoachFlashcard } from "@/types/study-coach";

const ratings = [
  {
    value: 1 as const,
    label: "Học lại",
    detail: "Ôn lại sau vài thẻ",
    color: "#be123c",
    background: "bg-red-50",
  },
  {
    value: 2 as const,
    label: "Khó",
    detail: "Lặp lại trong phiên",
    color: "#b45309",
    background: "bg-orange-50",
  },
  {
    value: 3 as const,
    label: "Tốt",
    detail: "Nhớ được",
    color: colors.brand[700],
    background: "bg-brand-50",
  },
  {
    value: 4 as const,
    label: "Dễ",
    detail: "Bỏ qua trong phiên, giãn lịch ôn",
    color: "#047857",
    background: "bg-emerald-50",
  },
];

interface PendingReview {
  rating: 1 | 2 | 3 | 4;
  clientEventId: string;
}

export function FlashcardsScreen({
  onBack,
  documentId,
}: {
  onBack?: () => void;
  documentId?: string;
}) {
  const { accessToken, user } = useAuth();
  const [mode, setMode] = useState<"DUE" | "ALL">("DUE");
  const [sessionEventId, setSessionEventId] = useState("");
  const sessionKey = `flashcards-${user?.id}-${documentId ?? "all"}-${mode}`;
  const submittingRef = useRef(false);
  const [cards, setCards] = useState<StudyCoachFlashcard[]>([]);
  const [total, setTotal] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const [attempts, setAttempts] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<PendingReview | null>(null);

  const load = useCallback(
    async (forceNew = false) => {
      if (!accessToken || user?.role !== "STUDENT") {
        setCards([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      setCards([]);
      setRevealed(false);
      setPending(null);
      try {
        const queue = await studyCoachApi.getFlashcardQueue(
          accessToken,
          documentId,
          mode,
        );
        const stored = !forceNew
          ? await readLearningState<StoredSession>(sessionKey)
          : null;
        const valid =
          stored &&
          Array.isArray(stored.ids) &&
          stored.ids.every((id) => typeof id === "string") &&
          Number.isInteger(stored.total) &&
          Number.isInteger(stored.reviewed) &&
          stored.mode === mode &&
          typeof stored.eventId === "string";
        const byId = new Map(queue.cards.map((card) => [card.id, card]));
        if (valid) await Promise.all(stored.ids.filter((id) => !byId.has(id)).map(async (id) => {
          try { byId.set(id, await studyCoachApi.getFlashcard(accessToken, id)); }
          catch (cause) { if ((cause as { status?: number }).status !== 404) throw cause; }
        }));
        const restored = valid
          ? stored.ids.flatMap((id) => {
              const card = byId.get(id);
              return card ? [card] : [];
            })
          : queue.cards;
        const next = {
          attempts: valid ? stored.attempts ?? {} : {},
          ids: restored.map((card) => card.id),
          total: valid ? stored.total : restored.length,
          reviewed: valid
            ? Math.max(stored.reviewed, stored.total - restored.length)
            : 0,
          eventId: valid ? stored.eventId : createClientEventId(),
          mode,
          pending:
            valid && stored.pending && restored[0]?.id === stored.ids[0]
              ? stored.pending
              : null,
        };
        setCards(restored);
        setAttempts(next.attempts);
        setTotal(next.total);
        setReviewed(next.reviewed);
        setSessionEventId(next.eventId);
        setPending(next.pending);
        if (next.pending) setRevealed(true);
        saveLearningState(sessionKey, next);
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Không thể tải flashcard.",
        );
      } finally {
        setLoading(false);
      }
    },
    [accessToken, documentId, user?.role, mode, sessionKey],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const current = cards[0];

  async function submit(rating: 1 | 2 | 3 | 4, existingId?: string) {
    if (!accessToken || !current || submittingRef.current) return;
    const clientEventId = existingId ?? createClientEventId();
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    setPending({ rating, clientEventId });
    saveLearningState(sessionKey, {
      ids: cards.map((card) => card.id),
      total,
      reviewed,
      eventId: sessionEventId,
      mode,
      pending: { rating, clientEventId },
      attempts,
    });
    try {
      await studyCoachApi.reviewFlashcard(
        accessToken,
        current.id,
        rating,
        clientEventId,
      );
      const next = advanceFlashcardQueue(cards, attempts, rating);
      const nextReviewed = reviewed + (next.completed ? 1 : 0);
      if (!next.cards.length && documentId)
        await studyCoachApi.completeFlashcardSession(accessToken, {
          documentId,
          reviewedCardCount: total,
          mode,
          clientEventId: `${sessionEventId}-complete`,
        });
      saveLearningState(
        sessionKey,
        next.cards.length > 0
          ? {
              ids: next.cards.map((card) => card.id),
              attempts: next.attempts,
              total,
              reviewed: nextReviewed,
              eventId: sessionEventId,
              mode,
              pending: null,
            }
          : null,
      );
      setCards(next.cards);
      setAttempts(next.attempts);
      setReviewed(nextReviewed);
      setRevealed(false);
      setPending(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Không thể lưu lịch ôn.",
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <Screen className="items-center justify-center">
        <ScreenState loading />
      </Screen>
    );
  }

  return (
    <Screen
      scrollable
      className="pb-32 pt-4"
      scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}
    >
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại Study Coach"
          onPress={onBack}
          className="mb-2 min-h-11 flex-row items-center"
        >
          <Icon name="arrow-left" size={18} color={colors.muted} />
          <Text variant="label" className="ml-2 font-bold text-muted">Study Coach</Text>
        </Pressable>
      ) : null}
      <AppHeader eyebrow="AI Study Coach" title="Flashcards" />
      <Chips
        label="Chế độ học"
        value={mode}
        onChange={(value) => {
          if (!submitting && !pending) setMode(value);
        }}
        items={[
          { id: "DUE", label: "Đến hạn và thẻ mới" },
          { id: "ALL", label: "Học tất cả" },
        ]}
      />
      <Text variant="label" className="font-normal mt-2 text-muted">
        Tự nhớ câu trả lời, lật thẻ rồi đánh giá để hệ thống lên lịch ôn tiếp
        theo.
      </Text>

      <Text variant="label" className="mt-3 font-bold text-muted">
        Mỗi phiên lấy tối đa 20 thẻ. Thẻ khó lặp tối đa 3 lượt; thẻ dễ được bỏ qua trong phiên.
      </Text>

      {error && !current ? (
        <AppCard className="mt-7 items-center p-6">
          <Icon name="alert-circle" size={28} color="#be123c" />
          <Text
            accessibilityRole="alert"
            variant="label" className="mt-3 text-center font-semibold text-red-700"
          >
            {error}
          </Text>
          <AppButton
            className="mt-5"
            label="Thử lại"
            onPress={() => void load()}
          />
        </AppCard>
      ) : null}

      {!error && !current ? (
        <AppCard className="mt-7 items-center p-7">
          <Icon
            name={total ? "check-circle" : "book-open"}
            size={32}
            color={colors.brand[700]}
          />
          <Text variant="heading" className="mt-4 text-center font-extrabold text-ink">
            {total ? "Hoàn thành phiên học" : "Chưa có flashcard cần học"}
          </Text>
          <Text variant="label" className="font-normal mt-2 text-center text-muted">
            {total
              ? `Bạn đã ôn ${reviewed}/${total} thẻ.`
              : "Bạn chưa có thẻ học. Hãy tải PDF trong Study Coach để AI tạo Flashcards."}
          </Text>
          {!total && onBack ? (
            <AppButton
              className="mt-5"
              label="Tải tài liệu trong Study Coach"
              onPress={onBack}
            />
          ) : null}
          <AppButton
            className="mt-3"
            label="Tải lại hàng đợi"
            variant="secondary"
            onPress={() => void load(true)}
          />
        </AppCard>
      ) : null}

      {current ? (
        <>
          <View className="mt-6">
            <View className="flex-row justify-between">
              <Text variant="caption" className="font-bold text-muted">
                {reviewed}/{total} đã ôn
              </Text>
              <Text variant="caption" className="font-bold text-muted">
                {cards.length} còn lại
              </Text>
            </View>
            <View className="mt-2 h-2 overflow-hidden rounded-full bg-white">
              <View
                className="h-full rounded-full bg-brand-600"
                style={{
                  width: `${total ? Math.round((reviewed / total) * 100) : 0}%`,
                }}
              />
            </View>
          </View>

          <AppCard className="mt-5 p-6">
            <View className="flex-row flex-wrap gap-2">
              <Text variant="caption" className="rounded-full bg-brand-50 px-3 py-1.5 font-bold text-brand-700">
                {current.concept.title || "Khái niệm"}
              </Text>
              <Text variant="caption" className="rounded-full bg-slate-50 px-3 py-1.5 font-bold text-muted">
                {current.queueKind === "DUE" ? "Đến hạn" : "Thẻ mới"}
              </Text>
            </View>
            {attempts[current.id] ? <Text variant="label" className="mt-4 font-bold text-amber-700">Ôn lại thẻ khó · đã gặp {attempts[current.id]}/3 lượt</Text> : null}
            <Text variant="caption" className="mt-8 font-bold uppercase tracking-wider text-subtle">
              Câu hỏi
            </Text>
            <Text variant="heading" className="mt-3 font-extrabold text-ink">
              {current.front}
            </Text>

            {!revealed ? (
              <View className="mt-9">
                <Text variant="label" className="font-normal mb-4 text-center text-muted">
                  Hãy tự trả lời trước khi lật thẻ.
                </Text>
                <AppButton
                  label="Hiện đáp án"
                  onPress={() => setRevealed(true)}
                />
              </View>
            ) : (
              <View
                className="mt-8 border-t border-slate-100 pt-7"
                accessibilityLiveRegion="polite"
              >
                <Text variant="caption" className="font-bold uppercase tracking-wider text-emerald-700">
                  Đáp án
                </Text>
                <Text variant="body" className="mt-3 font-semibold text-ink">
                  {current.back}
                </Text>
                {current.sourceReferences[0] ? (
                  <View className="mt-5 rounded-2xl bg-slate-50 p-4">
                    <Text variant="caption" className="font-bold text-muted">
                      Nguồn
                      {current.sourceReferences[0].pageNumber
                        ? ` · trang ${current.sourceReferences[0].pageNumber}`
                        : ""}
                    </Text>
                    <Text variant="label" className="font-normal mt-2 text-muted">
                      {current.sourceReferences[0].excerpt}
                    </Text>
                  </View>
                ) : null}
                <Text variant="label" className="mt-7 font-extrabold text-ink">
                  Bạn nhớ thẻ này thế nào?
                </Text>
                <View className="mt-3 flex-row flex-wrap gap-2">
                  {ratings.map((rating) => (
                    <Pressable
                      key={rating.value}
                      accessibilityRole="button"
                      accessibilityLabel={`${rating.value}: ${rating.label}, ${rating.detail}`}
                      disabled={submitting || Boolean(pending && error)}
                      onPress={() => void submit(rating.value)}
                      className={`min-h-16 min-w-[47%] flex-1 justify-center rounded-2xl px-4 ${rating.background} ${submitting || (pending && error) ? "opacity-50" : ""}`}
                    >
                      <Text
                        variant="label" className="font-extrabold"
                        style={{ color: rating.color }}
                      >
                        {rating.value} · {rating.label}
                      </Text>
                      <Text variant="caption" className="mt-1 text-muted">
                        {rating.detail}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {submitting ? (
                  <View className="mt-4 flex-row items-center">
                    <ActivityIndicator color={colors.brand[700]} />
                    <Text variant="label" className="ml-2 font-bold text-brand-700">
                      Đang lưu lịch ôn...
                    </Text>
                  </View>
                ) : null}
                {error && pending ? (
                  <View className="mt-4 rounded-2xl bg-red-50 p-4">
                    <Text
                      accessibilityRole="alert"
                      variant="label" className="font-semibold text-red-700"
                    >
                      {error}
                    </Text>
                    <AppButton
                      className="mt-3"
                      variant="secondary"
                      label="Thử gửi lại"
                      onPress={() =>
                        void submit(pending.rating, pending.clientEventId)
                      }
                    />
                  </View>
                ) : null}
              </View>
            )}
          </AppCard>
        </>
      ) : null}
    </Screen>
  );
}

function createClientEventId(): string {
  return `flashcard-review-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
