import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import { Screen } from "@/components/layout/Screen";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { colors } from "@/theme/colors";
import type { StudyCoachFlashcard } from "@/types/study-coach";

const ratings = [
  { value: 1 as const, label: "Học lại", detail: "Không nhớ", color: "#be123c", background: "bg-red-50" },
  { value: 2 as const, label: "Khó", detail: "Rất khó", color: "#b45309", background: "bg-orange-50" },
  { value: 3 as const, label: "Tốt", detail: "Nhớ được", color: colors.brand[700], background: "bg-brand-50" },
  { value: 4 as const, label: "Dễ", detail: "Rất dễ", color: "#047857", background: "bg-emerald-50" },
];

interface PendingReview {
  rating: 1 | 2 | 3 | 4;
  clientEventId: string;
}

export function FlashcardsScreen({ onBack, documentId }: { onBack?: () => void; documentId?: string }) {
  const { accessToken, user } = useAuth();
  const submittingRef = useRef(false);
  const [cards, setCards] = useState<StudyCoachFlashcard[]>([]);
  const [total, setTotal] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<PendingReview | null>(null);

  const load = useCallback(async () => {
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
      const queue = await studyCoachApi.getFlashcardQueue(accessToken, documentId);
      setCards(queue.cards);
      setTotal(queue.cards.length);
      setReviewed(0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải flashcard.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, documentId, user?.role]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && !submittingRef.current) void load();
    });
    return () => subscription.remove();
  }, [load]);

  const current = cards[0];

  async function submit(rating: 1 | 2 | 3 | 4, existingId?: string) {
    if (!accessToken || !current || submittingRef.current) return;
    const clientEventId = existingId ?? createClientEventId();
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    setPending({ rating, clientEventId });
    try {
      await studyCoachApi.reviewFlashcard(accessToken, current.id, rating, clientEventId);
      setCards((items) => items.slice(1));
      setReviewed((value) => value + 1);
      setRevealed(false);
      setPending(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể lưu lịch ôn.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (loading) {
    return <Screen className="items-center justify-center"><ScreenState loading /></Screen>;
  }

  return (
    <Screen scrollable className="pb-32 pt-4" scrollViewProps={{ keyboardShouldPersistTaps: "handled" }}>
      {onBack ? <Pressable accessibilityRole="button" accessibilityLabel="Quay lại Study Coach" onPress={onBack} className="mb-2 min-h-11 flex-row items-center"><Feather name="arrow-left" size={18} color={colors.muted} /><Text className="ml-2 font-bold text-muted">Study Coach</Text></Pressable> : null}
      <AppHeader eyebrow="AI Study Coach" title="Flashcards" />
      <Text className="mt-2 text-sm leading-6 text-muted">
        Tự nhớ câu trả lời, lật thẻ rồi đánh giá để hệ thống lên lịch ôn tiếp theo.
      </Text>

      <Text className="mt-3 text-sm font-bold text-muted">
        Tối đa 30 thẻ đến hạn và thẻ mới mỗi phiên.
      </Text>

      {error && !current ? (
        <AppCard className="mt-7 items-center p-6">
          <Feather name="alert-circle" size={28} color="#be123c" />
          <Text accessibilityRole="alert" className="mt-3 text-center text-sm font-semibold text-red-700">{error}</Text>
          <AppButton className="mt-5" label="Thử lại" onPress={() => void load()} />
        </AppCard>
      ) : null}

      {!error && !current ? (
        <AppCard className="mt-7 items-center p-7">
          <Feather name={total ? "check-circle" : "book-open"} size={32} color={colors.brand[700]} />
          <Text className="mt-4 text-center text-xl font-extrabold text-ink">
            {total ? "Hoàn thành phiên học" : "Chưa có flashcard cần học"}
          </Text>
          <Text className="mt-2 text-center text-sm leading-6 text-muted">
            {total ? `Bạn đã ôn ${reviewed}/${total} thẻ.` : "Bạn chưa có thẻ học. Hãy tải PDF trong Study Coach để AI tạo Flashcards."}
          </Text>
          {!total && onBack ? <AppButton className="mt-5" label="Tải tài liệu trong Study Coach" onPress={onBack} /> : null}
          <AppButton className="mt-3" label="Tải lại hàng đợi" variant="secondary" onPress={() => void load()} />
        </AppCard>
      ) : null}

      {current ? (
        <>
          <View className="mt-6">
            <View className="flex-row justify-between">
              <Text className="text-xs font-bold text-muted">{reviewed}/{total} đã ôn</Text>
              <Text className="text-xs font-bold text-muted">{cards.length} còn lại</Text>
            </View>
            <View className="mt-2 h-2 overflow-hidden rounded-full bg-white">
              <View className="h-full rounded-full bg-brand-600" style={{ width: `${total ? Math.round((reviewed / total) * 100) : 0}%` }} />
            </View>
          </View>

          <AppCard className="mt-5 p-6">
            <View className="flex-row flex-wrap gap-2">
              <Text className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                {current.concept.title || "Khái niệm"}
              </Text>
              <Text className="rounded-full bg-slate-50 px-3 py-1.5 text-xs font-bold text-muted">
                {current.queueKind === "DUE" ? "Đến hạn" : "Thẻ mới"}
              </Text>
            </View>
            <Text className="mt-8 text-xs font-bold uppercase tracking-wider text-subtle">Câu hỏi</Text>
            <Text className="mt-3 text-xl font-extrabold leading-8 text-ink">{current.front}</Text>

            {!revealed ? (
              <View className="mt-9">
                <Text className="mb-4 text-center text-sm text-muted">Hãy tự trả lời trước khi lật thẻ.</Text>
                <AppButton label="Hiện đáp án" onPress={() => setRevealed(true)} />
              </View>
            ) : (
              <View className="mt-8 border-t border-slate-100 pt-7" accessibilityLiveRegion="polite">
                <Text className="text-xs font-bold uppercase tracking-wider text-emerald-700">Đáp án</Text>
                <Text className="mt-3 text-base font-semibold leading-7 text-ink">{current.back}</Text>
                {current.sourceReferences[0] ? (
                  <View className="mt-5 rounded-2xl bg-slate-50 p-4">
                    <Text className="text-xs font-bold text-muted">
                      Nguồn{current.sourceReferences[0].pageNumber ? ` · trang ${current.sourceReferences[0].pageNumber}` : ""}
                    </Text>
                    <Text className="mt-2 text-sm leading-5 text-muted">{current.sourceReferences[0].excerpt}</Text>
                  </View>
                ) : null}
                <Text className="mt-7 text-sm font-extrabold text-ink">Bạn nhớ thẻ này thế nào?</Text>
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
                      <Text className="font-extrabold" style={{ color: rating.color }}>{rating.value} · {rating.label}</Text>
                      <Text className="mt-1 text-xs text-muted">{rating.detail}</Text>
                    </Pressable>
                  ))}
                </View>
                {submitting ? <View className="mt-4 flex-row items-center"><ActivityIndicator color={colors.brand[700]} /><Text className="ml-2 text-sm font-bold text-brand-700">Đang lưu lịch ôn...</Text></View> : null}
                {error && pending ? (
                  <View className="mt-4 rounded-2xl bg-red-50 p-4">
                    <Text accessibilityRole="alert" className="text-sm font-semibold text-red-700">{error}</Text>
                    <AppButton className="mt-3" variant="secondary" label="Thử gửi lại" onPress={() => void submit(pending.rating, pending.clientEventId)} />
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
