import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/layout/Screen";
import { AppCard } from "@/components/ui/AppCard";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import {
  actionLabels,
  isInsightDisabled,
  safeStudyCoachError,
} from "@/features/study-coach/study-coach-view";
import { colors } from "@/theme/colors";
import { AppButton } from "@/components/ui/AppButton";
import type { StudentNavigate } from "@/navigation/student-routes";
import type {
  InsightActionType,
  InsightScope,
  LearningInsight,
} from "@/types/study-coach";

export function StudyCoachInsightsScreen({
  onBack,
  onFlashcards,
  onQuiz,
  onMastery,
  initialDocumentId,
  onNavigate,
}: {
  onNavigate?: StudentNavigate;
  onBack: () => void;
  onFlashcards: () => void;
  onQuiz: () => void;
  onMastery: () => void;
  initialDocumentId?: string;
}) {
  const { accessToken } = useAuth();
  const posting = useRef(false);
  const [scope, setScope] = useState<InsightScope>(
    initialDocumentId ? "DOCUMENT" : "STUDENT",
  );
  const [language, setLanguage] = useState<"vi" | "en">("vi");
  const [documentId, setDocumentId] = useState(initialDocumentId ?? "");
  const [documents, setDocuments] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [insight, setInsight] = useState<LearningInsight | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError("");
    try {
      const capabilities = await studyCoachApi.getCapabilities(accessToken);
      if (!capabilities.insights.enabled) {
        setDisabled(true);
        setInsight(null);
        return;
      }
      setDisabled(false);
      const materials = capabilities.materials.enabled
        ? await studyCoachApi.getAllMaterials(accessToken)
        : { items: [] };
      const docs = materials.items
        .filter((item) => item.readyForStudy)
        .map((item) => ({ id: item.id, name: item.title }));
      setDocuments(docs);
      const selected =
        scope === "DOCUMENT" ? documentId || docs[0]?.id : undefined;
      if (scope === "DOCUMENT" && !selected) {
        setInsight(null);
        return;
      }
      if (selected && !documentId) setDocumentId(selected);
      const result = await studyCoachApi.getInsights(
        accessToken,
        scope,
        language,
        selected,
      );
      setInsight(result.items[0] ?? null);
    } catch (cause) {
      setError(safeStudyCoachError(cause, "Không thể tải phân tích."));
    } finally {
      setLoading(false);
    }
  }, [accessToken, documentId, language, scope]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void load();
    });
    return () => subscription.remove();
  }, [load]);
  async function generate() {
    if (
      !accessToken ||
      posting.current ||
      disabled ||
      (scope === "DOCUMENT" && !documentId)
    )
      return;
    posting.current = true;
    setGenerating(true);
    setError("");
    try {
      setInsight(
        await studyCoachApi.generateInsight(
          accessToken,
          scope,
          language,
          scope === "DOCUMENT" ? documentId : undefined,
        ),
      );
    } catch (cause) {
      if (isInsightDisabled(cause)) setDisabled(true);
      else setError(safeStudyCoachError(cause, "Không thể tạo phân tích."));
    } finally {
      posting.current = false;
      setGenerating(false);
    }
  }
  const go = (item: LearningInsight["nextActions"][number]) => {
    if (onNavigate)
      onNavigate({
        screen:
          item.actionType === "LEARN"
            ? "knowledge-map"
            : item.actionType === "REVIEW"
              ? "flashcards"
              : "study-quiz",
        materialId: item.documentId,
      });
    else if (item.actionType === "REVIEW") onFlashcards();
    else if (item.actionType === "LEARN") onMastery();
    else onQuiz();
  };
  useEffect(() => {
    if (insight?.status !== "PROCESSING") return;
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [insight?.status, load]);
  return (
    <Screen scrollable className="pb-32 pt-4">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại Study Coach"
        onPress={onBack}
        className="min-h-11 flex-row items-center"
      >
        <Icon name="arrow-left" size={18} color={colors.muted} />
        <Text variant="label" className="ml-2 font-bold text-muted">Study Coach</Text>
      </Pressable>
      <Text variant="caption" className="mt-4 font-bold uppercase tracking-widest text-violet-700">
        AI Study Coach
      </Text>
      <Text variant="display" className="mt-1 font-extrabold text-ink">
        Phân tích học tập
      </Text>
      <View
        className="mt-5 flex-row gap-2"
        accessibilityRole="radiogroup"
        accessibilityLabel="Phạm vi phân tích"
      >
        {(["STUDENT", "DOCUMENT"] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="radio"
            accessibilityState={{ checked: scope === item }}
            onPress={() => {
              setScope(item);
              setInsight(null);
            }}
            className={`min-h-11 flex-1 items-center justify-center rounded-2xl ${scope === item ? "bg-brand-600" : "bg-white"}`}
          >
            <Text
              variant="label" className={`font-bold ${scope === item ? "text-white" : "text-muted"}`}
            >
              {item === "STUDENT" ? "Tổng quan" : "Tài liệu"}
            </Text>
          </Pressable>
        ))}
      </View>
      {scope === "DOCUMENT" ? (
        <View
          className="mt-3 flex-row flex-wrap gap-2"
          accessibilityLabel="Chọn tài liệu"
        >
          {documents.map((document) => (
            <Pressable
              key={document.id}
              onPress={() => {
                setDocumentId(document.id);
                setInsight(null);
              }}
              className={`min-h-11 max-w-[48%] justify-center rounded-2xl px-3 ${documentId === document.id ? "bg-blue-100" : "bg-white"}`}
            >
              <Text numberOfLines={1} variant="caption" className="font-bold text-ink">
                {document.name}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View className="mt-3 flex-row gap-2">
        {(["vi", "en"] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: language === item }}
            onPress={() => {
              setLanguage(item);
              setInsight(null);
            }}
            className={`min-h-11 justify-center rounded-full px-4 ${language === item ? "bg-violet-100" : "bg-white"}`}
          >
            <Text variant="label" className="font-bold text-violet-800">
              {item === "vi" ? "Tiếng Việt" : "English"}
            </Text>
          </Pressable>
        ))}
      </View>
      {loading ? (
        <ScreenState loading />
      ) : error ? (
        <ScreenState
          icon="wifi-off"
          title="Chưa tải được phân tích"
          message={error}
          onRetry={() => void load()}
        />
      ) : disabled ? (
        <ScreenState
          icon="lock"
          title="Phân tích AI chưa được bật"
          message="Bạn vẫn có thể học flashcard, làm quiz và xem năng lực."
        />
      ) : insight ? (
        <View>
          <InsightCards insight={insight} go={go} />
          <AppButton
            label="Cập nhật phân tích"
            variant="secondary"
            className="mt-4"
            loading={generating}
            onPress={() => void generate()}
          />
        </View>
      ) : (
        <View>
          <ScreenState
            icon="zap"
            title={
              scope === "DOCUMENT" && !documentId
                ? "Chưa có tài liệu phù hợp"
                : "Chưa có phân tích"
            }
            message="Hãy hoàn thành một số hoạt động học tập trước để Study Coach có thể phân tích tiến trình của bạn."
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tạo phân tích"
            accessibilityState={{ disabled: generating }}
            disabled={generating || (scope === "DOCUMENT" && !documentId)}
            onPress={() => void generate()}
            className="min-h-12 flex-row items-center justify-center rounded-2xl bg-violet-600 px-5"
          >
            <Icon name="zap" size={18} color="white" />
            <Text variant="label" className="ml-2 font-extrabold text-white">
              {generating ? "Đang tạo..." : "Tạo phân tích"}
            </Text>
          </Pressable>
        </View>
      )}
    </Screen>
  );
}

function InsightCards({
  insight,
  go,
}: {
  insight: LearningInsight;
  go: (item: LearningInsight["nextActions"][number]) => void;
}) {
  if (insight.status === "PROCESSING")
    return (
      <ScreenState
        loading
        title="Đang tạo phân tích"
        message="Bạn có thể quay lại sau; màn hình không gửi thêm yêu cầu."
      />
    );
  return (
    <View className="mt-6 gap-4">
      <AppCard
        className="bg-violet-50 p-5"
        accessibilityLabel="Tóm tắt phân tích"
      >
        <View className="flex-row items-center justify-between">
          <Text variant="label" className="font-extrabold text-violet-950">
            {insight.scope === "DOCUMENT"
              ? "Theo tài liệu"
              : "Tổng quan của bạn"}
          </Text>
          <Text variant="caption" className="font-bold text-violet-700">
            {insight.isFresh ? "Mới nhất" : "Lịch sử"}
          </Text>
        </View>
        <Text variant="body" className="mt-3 text-violet-900">
          {insight.summary}
        </Text>
        {insight.source !== "AI" ? (
          <Text variant="caption" className="mt-3 font-bold text-amber-700">
            {insight.source === "FALLBACK"
              ? "Gợi ý từ kết quả học tập."
              : "Cần thêm hoạt động học."}
          </Text>
        ) : null}
      </AppCard>
      <InsightGroup
        title="Điểm mạnh"
        items={insight.strengths}
        empty="Chưa có điểm mạnh đủ bằng chứng."
      />
      <InsightGroup
        title="Cần củng cố"
        items={insight.weakAreas}
        empty="Chưa có khái niệm thuộc nhóm cần củng cố."
      />
      <InsightGroup
        title="Tiến triển"
        items={insight.progress}
        empty="Chưa đủ hai cửa sổ bằng chứng."
      />
      <View>
        <Text variant="heading" className="font-extrabold text-ink">
          Hành động tiếp theo
        </Text>
        {insight.nextActions.map((item) => (
          <Pressable
            key={`${item.priority}-${item.conceptId}`}
            accessibilityRole="button"
            accessibilityLabel={`${actionLabels[item.actionType]} ${item.conceptName}`}
            onPress={() => go(item)}
          >
            <AppCard className="mt-3 p-5">
              <Text variant="label" className="font-extrabold text-ink">
                {item.priority}. {actionLabels[item.actionType]}
              </Text>
              <Text variant="label" className="mt-1 font-bold text-brand-700">
                {item.conceptName}
              </Text>
              <Text variant="label" className="font-normal mt-2 text-muted">
                {item.reason}
              </Text>
            </AppCard>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
function InsightGroup({
  title,
  items,
  empty,
}: {
  title: string;
  items: Array<{ conceptId: string; conceptName: string; reason: string }>;
  empty: string;
}) {
  return (
    <View>
      <Text variant="heading" className="font-extrabold text-ink">{title}</Text>
      {items.length ? (
        items.map((item) => (
          <AppCard key={item.conceptId} className="mt-3 p-4">
            <Text variant="label" className="font-extrabold text-ink">{item.conceptName}</Text>
            <Text variant="label" className="font-normal mt-2 text-muted">
              {item.reason}
            </Text>
          </AppCard>
        ))
      ) : (
        <Text variant="label" className="font-normal mt-2 text-muted">{empty}</Text>
      )}
    </View>
  );
}
