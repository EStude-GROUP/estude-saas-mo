import { Alert } from "@/lib/alert";
import { toast } from "@/lib/toast";
import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, RefreshControl, View } from "react-native";
import { AppTextInput as TextInput } from "@/components/ui/Typography";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Screen } from "@/components/layout/Screen";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import { StudyCoachMaterialUpload } from "@/features/study-coach/components/StudyCoachMaterialUpload";
import { BrandHero, Chips } from "@/features/student/components/StudentUI";
import type { StudentNavigate } from "@/navigation/student-routes";
import {
  actionLabels,
  materialLifecycleLabels,
  masteryLabels,
  safeMaterialError,
} from "@/features/study-coach/study-coach-view";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type { ConceptMasteryState } from "@/types/study-coach";

const states: ConceptMasteryState[] = [
  "STRONG",
  "PROFICIENT",
  "DEVELOPING",
  "NEEDS_SUPPORT",
  "NEW",
];

interface Props {
  onNavigate?: StudentNavigate;
  onExamReview?: () => void;
  onFlashcards: () => void;
  onQuiz: () => void;
  onMastery: () => void;
  onInsights: () => void;
  onMaterial: (materialId: string) => void;
}

export function StudyCoachHomeScreen({
  onFlashcards,
  onQuiz,
  onMastery,
  onInsights,
  onMaterial,
  onExamReview,
  onNavigate,
}: Props) {
  const { accessToken } = useAuth();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const loader = useCallback(async () => {
    if (!accessToken) throw new Error("Phiên đăng nhập không hợp lệ.");
    const capabilities = await studyCoachApi.getCapabilities(accessToken);
    const [materials, mastery, insights, queue] = await Promise.all([
      capabilities.materials.enabled
        ? studyCoachApi.getAllMaterials(accessToken)
        : Promise.resolve({
            items: [],
            meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
          }),
      capabilities.mastery.enabled
        ? studyCoachApi.getMastery(accessToken)
        : Promise.resolve({ items: [], total: 0 }),
      capabilities.insights.enabled
        ? studyCoachApi.getInsights(accessToken)
        : Promise.resolve({ items: [], total: 0 }),
      capabilities.flashcards.enabled
        ? studyCoachApi.getFlashcardQueue(accessToken)
        : Promise.resolve({ actualSize: 0 }),
    ]);
    return { capabilities, materials, mastery, insights, queue };
  }, [accessToken]);
  const [pulling, setPulling] = useState(false);
  const { data, error, isLoading, reload, refresh } = useAsyncData(loader, [
    loader,
  ]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);
  useEffect(() => {
    if (
      !data?.materials.items.some(
        (material) => material.lifecycle === "PROCESSING",
      )
    )
      return;
    const timer = setInterval(() => {
      void refresh();
    }, 4_000);
    return () => clearInterval(timer);
  }, [data?.materials.items, refresh]);
  const insight = data?.insights.items[0];
  const action = insight?.nextActions[0];
  const materials =
    data?.materials.items.filter(
      (material) =>
        material.title
          .toLocaleLowerCase("vi")
          .includes(query.toLocaleLowerCase("vi")) &&
        (filter === "all" || material.lifecycle === filter),
    ) ?? [];
  const totalPages = Math.max(1, Math.ceil(materials.length / 10));
  const visible = materials.slice(
    (Math.min(page, totalPages) - 1) * 10,
    Math.min(page, totalPages) * 10,
  );
  function nextAction() {
    if (!action) return;
    if (onNavigate)
      onNavigate({
        screen:
          action.actionType === "REVIEW"
            ? "flashcards"
            : action.actionType === "LEARN"
              ? "knowledge-map"
              : "study-quiz",
        materialId: action.documentId,
      });
    else if (action.actionType === "REVIEW") onFlashcards();
    else if (action.actionType === "LEARN") onMaterial(action.documentId);
    else onQuiz();
  }

  const cancelMaterial = useCallback(
    async (materialId: string) => {
      if (!accessToken || cancellingId) return;
      setCancellingId(materialId);
      try {
        await studyCoachApi.cancelMaterial(accessToken, materialId);
        await refresh();
      } catch (cause) {
        toast.error("Không thể hủy xử lý", safeMaterialError(cause));
        await refresh();
      } finally {
        setCancellingId(null);
      }
    },
    [accessToken, cancellingId, refresh],
  );

  const confirmCancel = useCallback(
    (materialId: string) => {
      Alert.alert(
        "Hủy xử lý tài liệu?",
        "Bạn có thể bắt đầu xử lý lại tài liệu này sau.",
        [
          { text: "Tiếp tục xử lý", style: "cancel" },
          {
            text: "Hủy xử lý",
            style: "destructive",
            onPress: () => void cancelMaterial(materialId),
          },
        ],
      );
    },
    [cancelMaterial],
  );

  const readyCount =
    data?.materials.items.filter((material) => material.readyForStudy).length ??
    0;
  const pageNow = Math.min(page, totalPages);

  return (
    <Screen
      scrollable
      className="pb-32 pt-4"
      testID="study-coach-home"
      scrollViewProps={{
        refreshControl: (
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              void refresh().finally(() => setPulling(false));
            }}
            tintColor={colors.brand[600]}
            colors={[colors.brand[600]]}
          />
        ),
      }}
    >
      <BrandHero
        icon="brain-circuit"
        title="Study Coach"
        subtitle="Học tiếp từ đúng nơi bạn cần"
        stats={
          data
            ? [
                { value: data.materials.items.length, label: "tài liệu" },
                { value: readyCount, label: "sẵn sàng" },
                ...(data.queue.actualSize
                  ? [{ value: data.queue.actualSize, label: "thẻ ôn" }]
                  : []),
              ]
            : []
        }
      />
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Bắt đầu ${actionLabels[action.actionType]}`}
          onPress={nextAction}
          className="mt-5 min-h-14 flex-row items-center justify-center rounded-2xl bg-brand-600 px-5 shadow-sm"
        >
          <Text variant="lead" className="font-extrabold text-white">
            {actionLabels[action.actionType]}
          </Text>
          <Icon
            name="arrow-right"
            size={20}
            color="#ffffff"
            style={{ marginLeft: 8 }}
          />
        </Pressable>
      ) : null}
      {onExamReview ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ôn tập bài kiểm tra"
          onPress={onExamReview}
          className="mt-5 flex-row items-center gap-4 rounded-3xl border border-line bg-white p-4 shadow-sm"
        >
          <View className="size-12 items-center justify-center rounded-2xl bg-orange-500">
            <Icon name="clipboard" size={24} color="#ffffff" />
          </View>
          <View className="min-w-0 flex-1">
            <Text variant="heading" className="text-ink">
              Ôn tập bài kiểm tra
            </Text>
            <Text variant="label" className="mt-0.5 font-normal text-muted">
              Xem lại bài đã làm và câu trả lời sai
            </Text>
          </View>
          <Icon name="chevron-right" size={24} color={colors.subtle} />
        </Pressable>
      ) : null}
      {isLoading ? (
        <ScreenState loading />
      ) : error ? (
        <ScreenState
          icon="wifi-off"
          title="Chưa tải được Study Coach"
          message={error}
          onRetry={() => void reload()}
        />
      ) : data ? (
        <View className="mt-6 gap-7">
          <View>
            <SectionTitle title="Tiếp tục học" />
            <View className="mt-3 flex-row flex-wrap gap-3">
              {data.capabilities.flashcards.enabled ? (
                <Shortcut
                  label="Flashcards"
                  hint={
                    data.queue.actualSize
                      ? `${data.queue.actualSize} thẻ cần ôn`
                      : "Ôn nhanh khái niệm"
                  }
                  icon="layers"
                  tone="bg-brand-500"
                  onPress={onFlashcards}
                />
              ) : null}
              {data.capabilities.quiz.enabled ? (
                <Shortcut
                  label="Quiz"
                  hint="Luyện câu hỏi"
                  icon="help-circle"
                  tone="bg-violet-500"
                  onPress={onQuiz}
                />
              ) : null}
              {data.capabilities.mastery.enabled ? (
                <Shortcut
                  label="Năng lực"
                  hint="Mức độ thành thạo"
                  icon="target"
                  tone="bg-emerald-500"
                  onPress={onMastery}
                />
              ) : null}
              {data.capabilities.insights.enabled ? (
                <Shortcut
                  label="Phân tích"
                  hint="Gợi ý từ AI"
                  icon="zap"
                  tone="bg-orange-500"
                  onPress={onInsights}
                />
              ) : null}
            </View>
          </View>
          {data.capabilities.materials.enabled ? (
            <View>
              <SectionTitle title="Tài liệu của bạn" />
              {data.capabilities.processing.enabled && accessToken ? (
                <StudyCoachMaterialUpload
                  accessToken={accessToken}
                  onUploaded={reload}
                />
              ) : (
                <AppCard className="mt-3 p-4">
                  <Text variant="label" className="font-bold text-orange-700">
                    Dịch vụ xử lý tài liệu chưa được cấu hình đầy đủ. Nội dung
                    đã xử lý vẫn có thể sử dụng.
                  </Text>
                </AppCard>
              )}
              <View className="mt-4 gap-3">
                <View className="h-14 flex-row items-center rounded-2xl border border-line bg-white px-4">
                  <Icon name="search" size={22} color={colors.muted} />
                  <TextInput
                    accessibilityLabel="Tìm tài liệu"
                    value={query}
                    onChangeText={(value) => {
                      setQuery(value);
                      setPage(1);
                    }}
                    placeholder="Tìm tài liệu"
                    placeholderTextColor={colors.subtle}
                    returnKeyType="search"
                    variant="lead"
                    className="min-w-0 flex-1 px-3 text-ink"
                  />
                  {query ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Xoá tìm kiếm"
                      hitSlop={10}
                      onPress={() => {
                        setQuery("");
                        setPage(1);
                      }}
                    >
                      <Icon name="x" size={22} color={colors.muted} />
                    </Pressable>
                  ) : null}
                </View>
                <Chips
                  label="Trạng thái tài liệu"
                  value={filter}
                  onChange={(value) => {
                    setFilter(value);
                    setPage(1);
                  }}
                  items={[
                    { id: "all", label: "Tất cả" },
                    { id: "READY", label: "Sẵn sàng học" },
                    { id: "PROCESSING", label: "Đang xử lý" },
                    { id: "FAILED", label: "Lỗi xử lý" },
                    { id: "CANCELLED", label: "Đã hủy" },
                  ]}
                />
                <Text variant="label" className="font-normal text-muted">
                  {materials.length} tài liệu
                  {totalPages > 1 ? ` · trang ${pageNow}/${totalPages}` : ""}
                </Text>
              </View>
              {visible.length ? (
                <View className="mt-3 gap-3">
                  {visible.map((material) => (
                    <AppCard key={material.id} className="p-4">
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Mở tài liệu ${material.title}`}
                        onPress={() => onMaterial(material.id)}
                        className="flex-row items-center gap-4"
                      >
                        <View
                          className={`size-12 items-center justify-center rounded-2xl ${material.readyForStudy ? "bg-emerald-50" : "bg-orange-50"}`}
                        >
                          <Icon
                            name="file-text"
                            size={24}
                            color={
                              material.readyForStudy ? "#047857" : "#c2410c"
                            }
                          />
                        </View>
                        <View className="min-w-0 flex-1">
                          <Text
                            variant="body"
                            className="font-extrabold text-ink"
                            numberOfLines={2}
                          >
                            {material.title}
                          </Text>
                          <View className="mt-1.5 flex-row flex-wrap items-center gap-2">
                            <View
                              className={`rounded-lg px-2.5 py-1 ${material.readyForStudy ? "bg-emerald-50" : "bg-orange-50"}`}
                            >
                              <Text
                                variant="caption"
                                className={`font-bold ${material.readyForStudy ? "text-emerald-700" : "text-orange-700"}`}
                              >
                                {material.readyForStudy
                                  ? "Sẵn sàng học"
                                  : materialLifecycleLabels[material.lifecycle]}
                              </Text>
                            </View>
                            <Text variant="caption" className="text-muted">
                              {Math.max(1, Math.round(material.size / 1024))} KB
                            </Text>
                          </View>
                        </View>
                        <Icon
                          name="chevron-right"
                          size={24}
                          color={colors.subtle}
                        />
                      </Pressable>
                      {material.lifecycle === "PROCESSING" ? (
                        <AppButton
                          label={
                            cancellingId === material.id
                              ? "Đang hủy..."
                              : "Hủy xử lý"
                          }
                          variant="danger"
                          loading={cancellingId === material.id}
                          className="mt-4"
                          onPress={() => confirmCancel(material.id)}
                        />
                      ) : null}
                    </AppCard>
                  ))}
                </View>
              ) : (
                <AppCard className="mt-3 items-center p-6">
                  <View className="size-14 items-center justify-center rounded-2xl bg-brand-50">
                    <Icon name="file-text" size={26} color={colors.brand[600]} />
                  </View>
                  <Text variant="heading" className="mt-3 text-center text-ink">
                    Không có tài liệu phù hợp
                  </Text>
                  <Text variant="label" className="mt-1 text-center font-normal text-muted">
                    Chọn môn học và tải PDF ở phía trên để bắt đầu.
                  </Text>
                </AppCard>
              )}
              {totalPages > 1 ? (
                <View className="mt-3 flex-row gap-3">
                  <AppButton
                    label="Trang trước"
                    fullWidth={false}
                    className="flex-1"
                    variant="secondary"
                    disabled={page <= 1}
                    onPress={() => setPage(page - 1)}
                  />
                  <AppButton
                    label="Trang sau"
                    fullWidth={false}
                    className="flex-1"
                    variant="secondary"
                    disabled={page >= totalPages}
                    onPress={() => setPage(page + 1)}
                  />
                </View>
              ) : null}
            </View>
          ) : null}
          {data.capabilities.mastery.enabled ? (
            <View>
              <SectionTitle title="Năng lực theo khái niệm" />
              {data.mastery.items.length ? (
                <View
                  className="mt-3 flex-row flex-wrap gap-2"
                  accessibilityLabel="Tổng quan năng lực"
                >
                  {states.map((state) => (
                    <View
                      key={state}
                      className="min-w-[47%] flex-1 rounded-2xl bg-white p-4"
                    >
                      <Text variant="title" className="font-extrabold text-ink">
                        {
                          data.mastery.items.filter(
                            (item) => item.state === state,
                          ).length
                        }
                      </Text>
                      <Text variant="label" className="mt-1 font-bold text-muted">
                        {masteryLabels[state]}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <AppCard className="mt-3 p-4">
                  <Text variant="label" className="font-normal text-muted">
                    Hoàn thành một vài câu hỏi để Study Coach bắt đầu hiểu tiến
                    trình của bạn.
                  </Text>
                </AppCard>
              )}
              <LinkButton
                label="Xem năng lực"
                icon="target"
                onPress={onMastery}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <Text variant="heading" className="text-xl font-extrabold text-ink">
      {title}
    </Text>
  );
}


function Shortcut({
  label,
  hint,
  icon,
  tone,
  onPress,
}: {
  label: string;
  hint: string;
  icon: IconName;
  tone: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-w-[46%] flex-1 rounded-3xl border border-line bg-white p-4 shadow-sm"
    >
      <View className={`size-12 items-center justify-center rounded-2xl ${tone}`}>
        <Icon name={icon} size={24} color="#ffffff" />
      </View>
      <Text variant="heading" className="mt-3 text-ink">
        {label}
      </Text>
      <Text variant="label" className="mt-0.5 font-normal text-muted" numberOfLines={1}>
        {hint}
      </Text>
    </Pressable>
  );
}
function LinkButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="mt-3 min-h-12 flex-row items-center justify-center rounded-2xl bg-brand-50"
    >
      <Icon name={icon} size={18} color={colors.brand[700]} />
      <Text variant="label" className="ml-2 font-extrabold text-brand-700">{label}</Text>
    </Pressable>
  );
}
