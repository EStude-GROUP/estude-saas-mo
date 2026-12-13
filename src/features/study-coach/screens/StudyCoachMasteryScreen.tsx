import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, ScrollView, View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Screen } from "@/components/layout/Screen";
import { BackButton } from "@/components/ui/BackButton";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import { masteryLabels } from "@/features/study-coach/study-coach-view";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type {
  ConceptMasteryState,
  ConceptMasteryView,
} from "@/types/study-coach";

/** Where a concept's actions lead; each one opens the concept's material. */
export type MasteryTarget = "study-quiz" | "flashcards" | "study-material";

const STATES: ConceptMasteryState[] = [
  "STRONG",
  "PROFICIENT",
  "DEVELOPING",
  "NEEDS_SUPPORT",
  "NEW",
];
const stateTone: Record<
  ConceptMasteryState,
  { bar: string; badge: string; text: string }
> = {
  STRONG: { bar: "bg-emerald-500", badge: "bg-emerald-50", text: "text-emerald-700" },
  PROFICIENT: { bar: "bg-brand-500", badge: "bg-brand-50", text: "text-brand-700" },
  DEVELOPING: { bar: "bg-amber-400", badge: "bg-amber-50", text: "text-amber-700" },
  NEEDS_SUPPORT: { bar: "bg-rose-500", badge: "bg-rose-50", text: "text-rose-700" },
  NEW: { bar: "bg-slate-300", badge: "bg-slate-100", text: "text-slate-600" },
};
const guidanceByDifficulty = {
  EASY: { title: "Ôn lại kiến thức nền", detail: "Làm câu cơ bản để củng cố phần chưa chắc." },
  MEDIUM: { title: "Luyện tập vừa sức", detail: "Tiếp tục với câu mức trung bình để làm chắc kiến thức." },
  HARD: { title: "Thử bài nâng cao", detail: "Làm câu khó hơn để hiểu sâu và vận dụng tốt hơn." },
} as const;

/** Same wording as the web progress page. */
export function practiceGuidance(item: ConceptMasteryView) {
  if (item.state === "NEW")
    return item.evidenceCount > 0
      ? { title: "Luyện thêm câu cơ bản", detail: "Cần thêm kết quả để xác định mức độ nắm vững." }
      : { title: "Bắt đầu từ kiến thức nền", detail: "Làm câu cơ bản để có kết quả đánh giá đầu tiên." };
  return guidanceByDifficulty[item.targetDifficulty];
}

export function StudyCoachMasteryScreen({
  onBack,
  onQuiz,
  onOpen,
  documentId,
}: {
  onBack: () => void;
  onQuiz: () => void;
  /** Open quiz / flashcards / the material for one concept's document. */
  onOpen?: (target: MasteryTarget, materialId: string) => void;
  documentId?: string;
}) {
  const { accessToken } = useAuth();
  const [filter, setFilter] = useState<ConceptMasteryState | "ALL">("ALL");
  // Load every state once and filter locally, so the overview and chip counts stay whole.
  const loader = useCallback(async () => {
    if (!accessToken) throw new Error("Phiên đăng nhập không hợp lệ.");
    const [mastery, materials] = await Promise.all([
      studyCoachApi.getMastery(accessToken, undefined, documentId),
      studyCoachApi.getMaterials(accessToken, 1, 50).catch(() => null),
    ]);
    const titles = new Map(
      (materials?.items ?? []).map((item) => [item.id, item.title]),
    );
    return { ...mastery, titles };
  }, [accessToken, documentId]);
  const { data, error, isLoading, reload } = useAsyncData(loader, [loader]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void reload();
    });
    return () => subscription.remove();
  }, [reload]);

  const items = data?.items ?? [];
  const minimum = Math.max(1, data?.policy?.minimumEvidenceRequired ?? 3);
  const visible =
    filter === "ALL" ? items : items.filter((item) => item.state === filter);
  const groups = Array.from(
    visible.reduce((map, item) => {
      map.set(item.documentId, [...(map.get(item.documentId) ?? []), item]);
      return map;
    }, new Map<string, ConceptMasteryView[]>()),
  );

  return (
    <Screen scrollable className="pb-32 pt-4">
      <BackButton onPress={onBack} />
      <Text variant="display" className="mt-4 font-extrabold text-ink">
        Năng lực
      </Text>

      {isLoading ? (
        <ScreenState loading />
      ) : error ? (
        <ScreenState
          icon="wifi-off"
          title="Chưa tải được năng lực"
          message={error}
          onRetry={() => void reload()}
        />
      ) : !items.length ? (
        <ScreenState
          icon="target"
          title="Chưa có dữ liệu năng lực"
          message="Hoàn thành một vài câu hỏi để Study Coach bắt đầu hiểu tiến trình của bạn."
          onRetry={onQuiz}
        />
      ) : (
        <>
          <Overview items={items} activity={data?.activity} />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="radiogroup"
            accessibilityLabel="Lọc trạng thái năng lực"
            className="-mx-5 mt-4"
            contentContainerClassName="gap-2 px-5"
          >
            {(["ALL", ...STATES] as const).map((item) => {
              const on = filter === item;
              const count =
                item === "ALL"
                  ? items.length
                  : items.filter((concept) => concept.state === item).length;
              if (!count && !on) return null;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setFilter(item)}
                  className={`h-10 flex-row items-center gap-1.5 rounded-full px-4 ${on ? "bg-brand-600" : "bg-white"}`}
                >
                  <Text variant="label" className={`font-bold ${on ? "text-white" : "text-muted"}`}>
                    {item === "ALL" ? "Tất cả" : masteryLabels[item]}
                  </Text>
                  <Text variant="caption" className={`font-bold ${on ? "text-white/80" : "text-subtle"}`}>
                    {count}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {groups.length ? (
            groups.map(([materialId, concepts]) => (
              <View key={materialId} className="mt-5">
                {!documentId ? (
                  <View className="mb-2 flex-row items-center gap-2">
                    <Icon name="book-open" size={18} color={colors.brand[700]} />
                    <Text
                      variant="label"
                      numberOfLines={1}
                      className="flex-1 font-extrabold text-ink"
                    >
                      {materialTitle(data?.titles.get(materialId))}
                    </Text>
                    <Text variant="caption" className="font-bold text-subtle">
                      {concepts.length}
                    </Text>
                  </View>
                ) : null}
                <View className="gap-2.5">
                  {concepts.map((item) => (
                    <ConceptCard
                      key={item.conceptId}
                      item={item}
                      minimum={minimum}
                      onOpen={onOpen}
                    />
                  ))}
                </View>
              </View>
            ))
          ) : (
            <View className="mt-5 items-center rounded-3xl border border-line bg-white px-6 py-8">
              <Text variant="body" className="text-center font-bold text-ink">
                Không có khái niệm ở mức này
              </Text>
              <Pressable onPress={() => setFilter("ALL")} className="mt-3 min-h-11 justify-center">
                <Text variant="label" className="font-bold text-brand-700">
                  Xem tất cả
                </Text>
              </Pressable>
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

function Overview({
  items,
  activity,
}: {
  items: ConceptMasteryView[];
  activity?: {
    flashcardSessionCount?: number;
    quizCompletionCount?: number;
  };
}) {
  const mastered = items.filter(
    (item) => item.state === "STRONG" || item.state === "PROFICIENT",
  ).length;
  const correct = items.reduce((sum, item) => sum + item.correctEvidence, 0);
  const answered = items.reduce(
    (sum, item) => sum + item.correctEvidence + item.incorrectEvidence,
    0,
  );
  return (
    <View className="mt-4 rounded-3xl bg-brand-700 p-5">
      <View className="flex-row items-baseline gap-1">
        <Text variant="display" className="font-extrabold text-white">
          {mastered}
        </Text>
        <Text variant="heading" className="font-bold text-white/60">
          /{items.length} đã vững
        </Text>
      </View>
      <View
        accessibilityLabel="Phân bố mức nắm vững"
        className="mt-3 h-2 flex-row gap-0.5 overflow-hidden rounded-full bg-white/15"
      >
        {STATES.map((state) => {
          const count = items.filter((item) => item.state === state).length;
          return count && state !== "NEW" ? (
            <View
              key={state}
              className={stateTone[state].bar}
              style={{ flex: count }}
            />
          ) : null;
        })}
        <View
          style={{
            flex: items.filter((item) => item.state === "NEW").length,
          }}
        />
      </View>
      <View className="mt-4 flex-row">
        <Stat
          value={answered ? `${Math.round((correct / answered) * 100)}%` : "—"}
          label="Đúng"
        />
        <Stat value={String(activity?.quizCompletionCount ?? 0)} label="Quiz" />
        <Stat
          value={String(activity?.flashcardSessionCount ?? 0)}
          label="Ôn thẻ"
        />
      </View>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1">
      <Text variant="heading" className="font-extrabold text-white">
        {value}
      </Text>
      <Text variant="caption" className="text-white/70">
        {label}
      </Text>
    </View>
  );
}

/** "Sinh_hoc_12_Chuong_1.pdf" → "Sinh hoc 12 Chuong 1". */
function materialTitle(value?: string) {
  if (!value) return "Tài liệu học tập";
  return value
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_]+/g, " ")
    .trim();
}

function ConceptCard({
  item,
  minimum,
  onOpen,
}: {
  item: ConceptMasteryView;
  minimum: number;
  onOpen?: (target: MasteryTarget, materialId: string) => void;
}) {
  const tone = stateTone[item.state];
  const classified = item.state !== "NEW";
  const percent = classified
    ? Math.round(Math.min(1, Math.max(0, item.masteryScore)) * 100)
    : Math.min(100, Math.round((item.evidenceCount / minimum) * 100));
  const answered = item.correctEvidence + item.incorrectEvidence;
  return (
    <View
      accessibilityLabel={`${item.conceptName}, ${masteryLabels[item.state]}`}
      className="rounded-3xl border border-line bg-white p-4"
    >
      <View className="flex-row items-center gap-3">
        <Text variant="body" numberOfLines={1} className="flex-1 font-extrabold text-ink">
          {item.conceptName}
        </Text>
        <View className={`rounded-full px-2.5 py-0.5 ${tone.badge}`}>
          <Text variant="caption" className={`font-bold ${tone.text}`}>
            {masteryLabels[item.state]}
          </Text>
        </View>
      </View>

      <View className="mt-3 flex-row items-center gap-3">
        <View className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
          <View
            className={`h-full rounded-full ${classified ? tone.bar : "bg-amber-400"}`}
            style={{ width: `${percent}%` }}
          />
        </View>
        <Text variant="caption" className="font-bold text-ink">
          {classified ? `${percent}%` : `${item.evidenceCount}/${minimum}`}
        </Text>
      </View>
      <Text variant="caption" numberOfLines={1} className="mt-1.5 text-subtle">
        {practiceGuidance(item).title}
        {answered ? ` · ${item.correctEvidence} đúng, ${item.incorrectEvidence} sai` : ""}
      </Text>

      {onOpen ? (
        <View className="mt-3 flex-row gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Luyện quiz ${item.conceptName}`}
            onPress={() => onOpen("study-quiz", item.documentId)}
            className="h-10 flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl bg-brand-600"
          >
            <Icon name="target" size={16} color="#ffffff" />
            <Text variant="label" className="font-bold text-white">
              Luyện ngay
            </Text>
          </Pressable>
          <IconAction
            icon="layers"
            label="Ôn thẻ ghi nhớ"
            onPress={() => onOpen("flashcards", item.documentId)}
          />
          <IconAction
            icon="book-open"
            label="Mở tài liệu"
            onPress={() => onOpen("study-material", item.documentId)}
          />
        </View>
      ) : null}
    </View>
  );
}

function IconAction({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="size-10 items-center justify-center rounded-2xl bg-brand-50"
    >
      <Icon name={icon} size={18} color={colors.brand[700]} />
    </Pressable>
  );
}
