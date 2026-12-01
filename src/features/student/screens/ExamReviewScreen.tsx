import { useState } from "react";
import { Pressable, View } from "react-native";
import { FilterButton, FilterSheet } from "@/components/ui/FilterSheet";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { learningApi } from "@/features/learning/api/learning-api";
import {
  StudentPage,
  Chips,
  DataState,
  dateLabel,
} from "@/features/student/components/StudentUI";
import { useAsyncData } from "@/hooks/useAsyncData";
import type { StudentNavigate } from "@/navigation/student-routes";
import { studentReviewAttempts } from "../student-view";
import { toVietnameseSubjectName } from "@/lib/subject-localization";

export function ExamReviewScreen({
  onBack,
  onNavigate,
}: {
  onBack?: () => void;
  onNavigate: StudentNavigate;
}) {
  const { accessToken } = useAuth();
  const state = useAsyncData(
    () => learningApi.getStudentOverview(accessToken!),
    [accessToken],
  );
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("all");
  const [priority, setPriority] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const reviewable = studentReviewAttempts(state.data?.examResults ?? []);
  const items = studentReviewAttempts(
    state.data?.examResults ?? [],
    query,
    subject,
    priority,
  );
  return (
    <StudentPage
      title="Ôn tập bài kiểm tra"
      subtitle="Xem kết quả, phân tích kiến thức cần củng cố và luyện tập theo bài đã nộp."
      onBack={onBack}
      onRefresh={() => void state.reload()}
      refreshing={state.isLoading}
    >
      <AppButton
        label="Ôn Flashcards"
        variant="secondary"
        onPress={() => onNavigate({ screen: "flashcards" })}
      />
      <AppButton
        label="Làm Quiz Study Coach"
        variant="secondary"
        onPress={() => onNavigate({ screen: "study-quiz" })}
      />
      <View className="flex-row items-end gap-2">
        <View className="flex-1">
          <AppTextField
            label="Tìm bài kiểm tra"
            icon="search"
            value={query}
            onChangeText={setQuery}
            placeholder="Tên bài hoặc môn học"
          />
        </View>
        <FilterButton
          label="Bộ lọc bài cần ôn"
          count={Number(subject !== "all") + Number(priority !== "all")}
          onPress={() => setShowFilters(true)}
        />
      </View>
      <FilterSheet
        visible={showFilters}
        onClose={() => setShowFilters(false)}
        onReset={() => {
          setSubject("all");
          setPriority("all");
        }}
        resultLabel={`Xem ${items.length} bài`}
      >
        <Chips
          label="Môn học"
          wrap
          value={subject}
          onChange={setSubject}
          items={[
            { id: "all", label: "Tất cả" },
            ...Array.from(
              new Map(
                reviewable.map((item) => [item.subjectId, item]),
              ).values(),
            ).map((item) => ({
              id: item.subjectId,
              label: toVietnameseSubjectName(item.subjectName),
            })),
          ]}
        />
        <Chips
          label="Ưu tiên ôn tập"
          wrap
          value={priority}
          onChange={setPriority}
          items={[
            { id: "all", label: "Tất cả" },
            { id: "support", label: "Cần củng cố" },
            { id: "optional", label: "Gợi ý ôn thêm" },
          ]}
        />
      </FilterSheet>
      <DataState state={state}>
        <AppCard className="p-5">
          <Text variant="body" className="font-bold text-ink">
            {reviewable.length} bài cần ôn ·{" "}
            {reviewable.filter((item) => item.percentage! < 50).length} bài cần
            củng cố
          </Text>
          <Text variant="label" className="font-normal mt-2 text-muted">
            Kết quả trung bình:{" "}
            {state.data?.summary.averagePercentage == null
              ? "Chưa có điểm"
              : `${state.data.summary.averagePercentage.toFixed(1)}%`}
          </Text>
        </AppCard>
        {items.map((item) => (
          <AppCard key={item.id} className="p-5">
            <Text variant="caption" className="font-bold text-brand-700">
              {toVietnameseSubjectName(item.subjectName)} · {item.className}
            </Text>
            <Text variant="heading" className="mt-2 font-bold text-ink">
              {item.title}
            </Text>
            <Text variant="label" className="mt-2 font-semibold text-brand-700">
              {item.percentage! < 30
                ? "Ưu tiên cao"
                : item.percentage! < 50
                  ? "Cần củng cố"
                  : "Gợi ý ôn thêm"}
            </Text>
            <Text variant="label" className="font-normal mt-2 text-muted">
              {item.percentage == null
                ? "Chưa công bố điểm"
                : `${item.percentage.toFixed(1)}%`}{" "}
              · {dateLabel(item.submittedAt)}
            </Text>
            <AppButton
              className="mt-4"
              label="Phân tích và ôn tập"
              onPress={() =>
                onNavigate({ screen: "analysis", attemptId: item.id })
              }
            />
            <Pressable
              accessibilityRole="button"
              className="mt-3 min-h-11 items-center justify-center"
              onPress={() =>
                onNavigate({ screen: "attempt", attemptId: item.id })
              }
            >
              <Text variant="label" className="font-bold text-brand-700">
                Xem bài làm
              </Text>
            </Pressable>
          </AppCard>
        ))}
        {!items.length ? (
          <Text variant="label" className="font-normal text-muted">
            Chưa có bài đã nộp phù hợp với bộ lọc.
          </Text>
        ) : null}
      </DataState>
    </StudentPage>
  );
}
