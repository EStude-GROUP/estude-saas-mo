import { useCallback, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/layout/Screen";
import { AppCard } from "@/components/ui/AppCard";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import { safeKnowledgeMapError } from "@/features/study-coach/study-coach-view";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";

export function StudyCoachKnowledgeMapScreen({ materialId, onBack }: { materialId: string; onBack: () => void }) {
  const { accessToken } = useAuth();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const loader = useCallback(async () => {
    if (!accessToken) throw new Error("Phiên đăng nhập không hợp lệ.");
    try {
      const capabilities = await studyCoachApi.getCapabilities(accessToken);
      if (!capabilities.knowledgeMap.enabled) throw new Error("Knowledge Map đang không khả dụng.");
      const map = await studyCoachApi.getKnowledgeMap(accessToken, materialId);
      setExpanded(new Set(map.topics.slice(0, 1).map((topic) => topic.id)));
      return map;
    } catch (cause) {
      throw new Error(safeKnowledgeMapError(cause));
    }
  }, [accessToken, materialId]);
  const { data, error, isLoading, reload } = useAsyncData(loader, [loader]);
  const names = useMemo(() => new Map(data?.topics.flatMap((topic) => topic.concepts.map((concept) => [concept.id, concept.title] as const)) ?? []), [data]);
  function toggle(id: string) { setExpanded((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }); }

  return <Screen scrollable className="pb-32 pt-4"><Pressable accessibilityRole="button" accessibilityLabel="Quay lại tài liệu" onPress={onBack} className="min-h-11 flex-row items-center"><Icon name="arrow-left" size={20} color={colors.muted} /><Text variant="label" className="ml-2 font-bold text-muted">Tài liệu</Text></Pressable>
    {isLoading ? <ScreenState loading /> : error ? <ScreenState icon="alert-circle" title="Chưa tải được Knowledge Map" message={error} onRetry={() => void reload()} /> : data ? <View className="mt-4 gap-3"><View className="rounded-[28px] bg-brand-700 p-6"><Text variant="caption" className="font-bold uppercase tracking-widest text-blue-100">{data.materialTitle}</Text><Text variant="title" className="mt-2 font-extrabold text-white">{data.title}</Text>{data.summary ? <Text variant="label" className="font-normal mt-3 text-blue-50">{data.summary}</Text> : null}</View>
      {!data.topics.length ? <ScreenState icon="book-open" title="Chưa có cấu trúc kiến thức" message="Tài liệu chưa có chủ đề hoặc khái niệm để hiển thị." /> : data.topics.map((topic) => { const open = expanded.has(topic.id); return <AppCard key={topic.id} className="overflow-hidden"><Pressable accessibilityRole="button" accessibilityLabel={`${open ? "Thu gọn" : "Mở rộng"} ${topic.title}`} accessibilityState={{ expanded: open }} onPress={() => toggle(topic.id)} className="min-h-16 flex-row items-center justify-between p-4"><View className="flex-1"><Text variant="body" className="font-extrabold text-ink">{topic.title}</Text><Text variant="caption" className="mt-1 font-bold text-muted">{topic.concepts.length} khái niệm</Text></View><Icon name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.brand[600]} /></Pressable>{open ? <View className="gap-3 border-t border-slate-100 p-4">{topic.summary ? <Text variant="label" className="font-normal text-muted">{topic.summary}</Text> : null}{topic.concepts.map((concept) => <View key={concept.id} className="rounded-2xl bg-canvas p-4"><Text variant="label" className="font-extrabold text-ink">{concept.title}</Text>{concept.definition ? <Text variant="label" className="font-normal mt-2 text-muted">{concept.definition}</Text> : null}</View>)}</View> : null}</AppCard>; })}
      {data.relations.length ? <AppCard className="p-4"><Text variant="heading" className="font-extrabold text-ink">Quan hệ kiến thức</Text><View className="mt-3 gap-2">{data.relations.map((relation) => <View key={relation.id} className="rounded-2xl bg-canvas p-3"><Text variant="label" className="font-normal text-ink"><Text className="font-extrabold">{names.get(relation.fromConceptId) ?? "Khái niệm"}</Text> → {relation.type} → <Text className="font-extrabold">{names.get(relation.toConceptId) ?? "Khái niệm"}</Text></Text></View>)}</View></AppCard> : null}
    </View> : null}
  </Screen>;
}
