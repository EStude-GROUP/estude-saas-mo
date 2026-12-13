import { Alert } from "@/lib/alert";
import { toast } from "@/lib/toast";
import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import {
  safeMaterialError,
  materialLifecycleLabels,
} from "@/features/study-coach/study-coach-view";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";

import { PracticeGeneration } from "@/features/study-coach/components/PracticeGeneration";

interface Props {
  materialId: string;
  onBack: () => void;
  onMap: () => void;
  onFlashcards: () => void;
  onQuiz: () => void;
  onMastery: () => void;
  onInsights: () => void;
}

export function StudyCoachMaterialDetailScreen({
  materialId,
  onBack,
  onMap,
  onFlashcards,
  onQuiz,
  onMastery,
  onInsights,
}: Props) {
  const { accessToken } = useAuth();
  const [action, setAction] = useState<"process" | "cancel" | "delete" | null>(
    null,
  );
  const loader = useCallback(async () => {
    if (!accessToken) throw new Error("Phiên đăng nhập không hợp lệ.");
    try {
      const capabilities = await studyCoachApi.getCapabilities(accessToken);
      if (!capabilities.materials.enabled)
        throw new Error("Tính năng tài liệu đang không khả dụng.");
      const material = await studyCoachApi.getMaterial(accessToken, materialId);
      return { capabilities, material };
    } catch (cause) {
      throw new Error(safeMaterialError(cause));
    }
  }, [accessToken, materialId]);
  const { data, error, isLoading, reload } = useAsyncData(loader, [loader]);
  useEffect(() => {
    if (data?.material.lifecycle !== "PROCESSING") return;
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void reload();
    }, 4000);
    return () => clearInterval(timer);
  }, [data?.material.lifecycle, reload]);

  const processAgain = useCallback(async () => {
    if (!accessToken || action) return;
    setAction("process");
    try {
      await studyCoachApi.processMaterial(accessToken, materialId);
      await reload();
    } catch (cause) {
      toast.error("Không thể xử lý tài liệu", safeMaterialError(cause));
    } finally {
      setAction(null);
    }
  }, [accessToken, action, materialId, reload]);

  const cancelProcessing = useCallback(async () => {
    if (!accessToken || action) return;
    setAction("cancel");
    try {
      await studyCoachApi.cancelMaterial(accessToken, materialId);
      await reload();
    } catch (cause) {
      toast.error("Không thể hủy xử lý", safeMaterialError(cause));
      await reload();
    } finally {
      setAction(null);
    }
  }, [accessToken, action, materialId, reload]);

  const confirmCancel = useCallback(() => {
    Alert.alert(
      "Hủy xử lý tài liệu?",
      "Bạn có thể bắt đầu xử lý lại tài liệu này sau.",
      [
        { text: "Tiếp tục xử lý", style: "cancel" },
        {
          text: "Hủy xử lý",
          style: "destructive",
          onPress: () => void cancelProcessing(),
        },
      ],
    );
  }, [cancelProcessing]);

  function remove() {
    Alert.alert(
      "Xóa tài liệu?",
      "Nội dung và các hoạt động liên quan sẽ được xử lý theo chính sách của hệ thống.",
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Xóa tài liệu",
          style: "destructive",
          onPress: () => {
            if (!accessToken || action) return;
            setAction("delete");
            void studyCoachApi
              .deleteMaterial(accessToken, materialId)
              .then(onBack)
              .catch((cause: unknown) =>
                toast.error("Không thể xóa", safeMaterialError(cause)),
              )
              .finally(() => setAction(null));
          },
        },
      ],
    );
  }
  return (
    <Screen scrollable className="pb-32 pt-4">
      <Back label="Study Coach" onPress={onBack} />
      {isLoading ? (
        <ScreenState loading />
      ) : error ? (
        <ScreenState
          icon="alert-circle"
          title="Không thể mở tài liệu"
          message={error}
          onRetry={() => void reload()}
        />
      ) : data ? (
        <View className="mt-4 gap-4">
          <AppCard className="p-5">
            <Text variant="caption" className="font-bold uppercase tracking-widest text-brand-700">
              Tài liệu Study Coach
            </Text>
            <Text variant="title" className="mt-2 font-extrabold text-ink">
              {data.material.title}
            </Text>
            <Text variant="label" className="mt-3 font-bold text-muted">
              {materialLifecycleLabels[data.material.lifecycle]}
            </Text>
            <View className="mt-5 flex-row flex-wrap gap-3">
              <Meta label="Loại tệp" value={data.material.mimeType} />
              <Meta
                label="Kích thước"
                value={`${Math.max(1, Math.round(data.material.size / 1024))} KB`}
              />
              <Meta
                label="Số trang"
                value={
                  data.material.pageCount === null
                    ? "Chưa có"
                    : String(data.material.pageCount)
                }
              />
              <Meta label="Phiên bản" value={String(data.material.version)} />
            </View>
          </AppCard>
          {!data.material.readyForStudy ? (
            <AppCard className="p-5" accessibilityLiveRegion="polite">
              <Text variant="heading" className="font-extrabold text-ink">
                Chưa thể bắt đầu học
              </Text>
              <Text variant="label" className="font-normal mt-2 text-muted">
                Trạng thái hiện tại:{" "}
                {materialLifecycleLabels[data.material.lifecycle]}. Bạn có thể
                bắt đầu học sau khi tài liệu được xử lý xong.
              </Text>
              {data.material.lifecycle === "PROCESSING" ? (
                <AppButton
                  label={action === "cancel" ? "Đang hủy..." : "Hủy xử lý"}
                  variant="danger"
                  loading={action === "cancel"}
                  disabled={Boolean(action)}
                  className="mt-4"
                  onPress={confirmCancel}
                />
              ) : null}
              {(data.material.lifecycle === "READY_TO_PROCESS" ||
                data.material.lifecycle === "FAILED" ||
                data.material.lifecycle === "CANCELLED") &&
              data.capabilities.processing.enabled ? (
                <AppButton
                  label={
                    action === "process" ? "Đang xếp hàng..." : "Xử lý lại"
                  }
                  loading={action === "process"}
                  disabled={Boolean(action)}
                  className="mt-4"
                  onPress={() => void processAgain()}
                />
              ) : null}
              {!data.capabilities.processing.enabled ? (
                <Text variant="label" className="mt-3 font-bold text-orange-700">
                  Dịch vụ xử lý tài liệu chưa được cấu hình đầy đủ.
                </Text>
              ) : null}
            </AppCard>
          ) : (
            <>
              <PracticeGeneration materialId={materialId} enabled={data.capabilities.processing.enabled} />
              <AppCard className="p-5">
                <Text variant="heading" className="font-extrabold text-ink">
                  Sẵn sàng học
                </Text>
                <Text variant="label" className="font-normal mt-2 text-muted">
                  Mở cấu trúc kiến thức hoặc bắt đầu một hoạt động học theo tài
                  liệu này.
                </Text>
                {data.capabilities.knowledgeMap.enabled ? (
                  <AppButton
                    label="Bắt đầu học"
                    className="mt-4"
                    onPress={onMap}
                  />
                ) : data.capabilities.flashcards.enabled ? (
                  <AppButton
                    label="Bắt đầu học"
                    className="mt-4"
                    onPress={onFlashcards}
                  />
                ) : null}
              </AppCard>
              <View className="flex-row flex-wrap gap-3">
                {data.capabilities.knowledgeMap.enabled ? (
                  <Action
                    label="Knowledge Map"
                    icon="share-2"
                    onPress={onMap}
                  />
                ) : null}
                {data.capabilities.flashcards.enabled ? (
                  <Action
                    label="Flashcards"
                    icon="layers"
                    onPress={onFlashcards}
                  />
                ) : null}
                {data.capabilities.quiz.enabled ? (
                  <Action label="Quiz" icon="help-circle" onPress={onQuiz} />
                ) : null}
                {data.capabilities.mastery.enabled ? (
                  <Action label="Tiến độ" icon="target" onPress={onMastery} />
                ) : null}
                {data.capabilities.insights.enabled ? (
                  <Action label="AI Insights" icon="zap" onPress={onInsights} />
                ) : null}
              </View>
            </>
          )}
          {["FAILED", "CANCELLED"].includes(data.material.lifecycle) ? (
            <AppButton
              label="Xóa tài liệu"
              variant="danger"
              disabled={!!action}
              onPress={remove}
            />
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

function Back({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Quay lại ${label}`}
      onPress={onPress}
      className="min-h-11 flex-row items-center"
    >
      <Icon name="arrow-left" size={20} color={colors.muted} />
      <Text variant="label" className="ml-2 font-bold text-muted">{label}</Text>
    </Pressable>
  );
}
function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[44%] flex-1">
      <Text variant="caption" className="font-bold text-subtle">{label}</Text>
      <Text variant="label" className="mt-1 font-extrabold text-ink">{value}</Text>
    </View>
  );
}
function Action({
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
      className="min-h-24 min-w-[46%] flex-1 rounded-3xl bg-white p-4"
    >
      <Icon name={icon} size={20} color={colors.brand[600]} />
      <Text variant="label" className="mt-3 font-extrabold text-ink">{label}</Text>
    </Pressable>
  );
}
