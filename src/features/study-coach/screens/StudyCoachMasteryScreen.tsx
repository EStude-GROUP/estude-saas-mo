import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/layout/Screen";
import { AppCard } from "@/components/ui/AppCard";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import {
  difficultyLabels,
  masteryLabels,
} from "@/features/study-coach/study-coach-view";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type { ConceptMasteryState } from "@/types/study-coach";

const filters: Array<ConceptMasteryState | "ALL"> = [
  "ALL",
  "STRONG",
  "PROFICIENT",
  "DEVELOPING",
  "NEEDS_SUPPORT",
  "NEW",
];

export function StudyCoachMasteryScreen({
  onBack,
  onQuiz,
  documentId,
}: {
  onBack: () => void;
  onQuiz: () => void;
  documentId?: string;
}) {
  const { accessToken } = useAuth();
  const [filter, setFilter] = useState<ConceptMasteryState | "ALL">("ALL");
  const loader = useCallback(() => {
    if (!accessToken) throw new Error("Phiên đăng nhập không hợp lệ.");
    return studyCoachApi.getMastery(
      accessToken,
      filter === "ALL" ? undefined : filter,
      documentId,
    );
  }, [accessToken, documentId, filter]);
  const { data, error, isLoading, reload } = useAsyncData(loader, [loader]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void reload();
    });
    return () => subscription.remove();
  }, [reload]);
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
      <Text variant="caption" className="mt-4 font-bold uppercase tracking-widest text-brand-700">
        Tiến trình học tập
      </Text>
      <Text variant="display" className="mt-1 font-extrabold text-ink">
        Năng lực học tập
      </Text>
      <Text variant="body" className="mt-2 text-muted">
        Theo dõi khái niệm đã nắm vững và chọn nội dung cần luyện tiếp.
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Lọc trạng thái năng lực"
        className="mt-5 flex-row flex-wrap gap-2"
      >
        {filters.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="radio"
            accessibilityState={{ checked: filter === item }}
            onPress={() => setFilter(item)}
            className={`min-h-11 justify-center rounded-full px-4 ${filter === item ? "bg-brand-600" : "bg-white"}`}
          >
            <Text
              variant="label" className={`font-bold ${filter === item ? "text-white" : "text-muted"}`}
            >
              {item === "ALL" ? "Tất cả" : masteryLabels[item]}
            </Text>
          </Pressable>
        ))}
      </View>
      {isLoading ? (
        <ScreenState loading />
      ) : error ? (
        <ScreenState
          icon="wifi-off"
          title="Chưa tải được năng lực"
          message={error}
          onRetry={() => void reload()}
        />
      ) : data?.items.length ? (
        <View className="mt-5 gap-3">
          {data.items.map((item) => (
            <AppCard
              key={item.conceptId}
              className="p-5"
              accessibilityLabel={`${item.conceptName}, ${masteryLabels[item.state]}`}
            >
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1">
                  <Text variant="body" className="font-extrabold text-ink">
                    {item.conceptName}
                  </Text>
                  <Text variant="caption" className="mt-1 text-subtle">
                    {item.evidenceCount} bằng chứng
                  </Text>
                </View>
                <Text variant="caption" className="rounded-full bg-brand-50 px-3 py-1 font-bold text-brand-700">
                  {masteryLabels[item.state]}
                </Text>
              </View>
              <View className="mt-4 flex-row items-center justify-between rounded-2xl bg-slate-50 p-3">
                <Text variant="label" className="font-normal text-muted">Luyện tiếp theo</Text>
                <Text variant="label" className="font-extrabold text-ink">
                  {difficultyLabels[item.targetDifficulty]}
                </Text>
              </View>
            </AppCard>
          ))}
        </View>
      ) : (
        <ScreenState
          icon="target"
          title="Chưa có dữ liệu năng lực"
          message="Hoàn thành một vài câu hỏi để Study Coach bắt đầu hiểu tiến trình của bạn."
          onRetry={onQuiz}
        />
      )}
    </Screen>
  );
}
