import { Alert } from "@/lib/alert";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import {
  AppText as Text,
  AppTextInput as TextInput,
} from "@/components/ui/Typography";
import { Icon } from "@/components/ui/Icon";
import { colors } from "@/theme/colors";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studentApi } from "@/features/student/api/student-api";
import {
  BrandHero,
  StudentPage,
  Chips,
  DataState,
  ErrorNotice,
  LabelValue,
  dateLabel,
} from "@/features/student/components/StudentUI";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import {
  studentRouteFromUrl,
  type StudentNavigate,
} from "@/navigation/student-routes";
import type {
  LearningPlan,
  LearningTask,
  LearningSupportRequest,
} from "@/types/assessment";

const statusLabels: Record<LearningPlan["status"], string> = {
  DRAFT: "Bản nháp",
  ASSIGNED: "Được giao",
  IN_PROGRESS: "Đang học",
  WAITING_REASSESSMENT: "Chờ đánh giá lại",
  COMPLETED: "Hoàn thành",
  ACHIEVED: "Đạt mục tiêu",
  NEEDS_ADJUSTMENT: "Cần điều chỉnh",
  CANCELLED: "Đã hủy",
};
export function LearningPlansScreen({
  onBack,
  onNavigate,
}: {
  onBack?: () => void;
  onNavigate: StudentNavigate;
}) {
  const { accessToken } = useAuth();
  const state = useAsyncData(
    () => studentApi.plans(accessToken!),
    [accessToken],
  );
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const items =
    state.data?.filter(
      (plan) =>
        plan.title
          .toLocaleLowerCase("vi")
          .includes(query.toLocaleLowerCase("vi")) &&
        (filter === "all" ||
          (filter === "active" ? ACTIVE : DONE).includes(plan.status)),
    ) ?? [];
  const activeCount =
    state.data?.filter((plan) => ACTIVE.includes(plan.status)).length ?? 0;
  const doneCount =
    state.data?.filter((plan) => DONE.includes(plan.status)).length ?? 0;
  const filtered = Boolean(query.trim()) || filter !== "all";
  return (
    <StudentPage
      title="Lộ trình ôn tập"
      hideHeader
      onBack={onBack}
      onRefresh={() => void state.reload()}
      refreshing={state.isLoading}
    >
      <BrandHero
        icon="list-checks"
        title="Lộ trình ôn tập"
        subtitle="Bước ôn tập và mục tiêu từ giáo viên"
        inset={!onBack}
        stats={
          state.data?.length
            ? [
                { value: activeCount, label: "đang học" },
                { value: doneCount, label: "đã xong" },
              ]
            : []
        }
      />
      <View className="mt-2 h-14 flex-row items-center rounded-2xl border border-line bg-white px-4">
        <Icon name="search" size={22} color={colors.muted} />
        <TextInput
          accessibilityLabel="Tìm lộ trình"
          value={query}
          onChangeText={setQuery}
          placeholder="Tìm theo tên lộ trình"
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
            onPress={() => setQuery("")}
          >
            <Icon name="x" size={22} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Trạng thái"
        className="flex-row rounded-2xl bg-slate-100 p-1"
      >
        {FILTERS.map((item) => {
          const on = filter === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityLabel={item.label}
              accessibilityState={{ checked: on }}
              onPress={() => setFilter(item.id)}
              className={`min-h-11 flex-1 items-center justify-center rounded-xl px-2 ${on ? "bg-white" : ""}`}
            >
              <Text
                variant="label"
                numberOfLines={1}
                className={`font-bold ${on ? "text-brand-700" : "text-muted"}`}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {state.isLoading || state.error ? (
        <DataState state={state}>{null}</DataState>
      ) : items.length ? (
        <View className="gap-3">
          {items.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              onPress={() => onNavigate({ screen: "plan", planId: plan.id })}
            />
          ))}
        </View>
      ) : (
        <AppCard className="items-center px-6 py-8">
          <View className="size-16 items-center justify-center rounded-3xl bg-brand-50">
            <Icon
              name={filtered ? "search" : "list-checks"}
              size={30}
              color={colors.brand[600]}
            />
          </View>
          <Text variant="heading" className="mt-4 text-center text-ink">
            {filtered ? "Không tìm thấy lộ trình" : "Chưa có lộ trình nào"}
          </Text>
          <Text variant="label" className="mt-1.5 text-center font-normal text-muted">
            {filtered
              ? "Thử từ khoá khác hoặc chọn trạng thái Tất cả."
              : "Khi giáo viên giao lộ trình ôn tập, bạn sẽ thấy các bước cần làm ở đây."}
          </Text>
          {filtered ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setQuery("");
                setFilter("all");
              }}
              className="mt-4 min-h-11 justify-center rounded-full bg-brand-50 px-5"
            >
              <Text variant="label" className="font-bold text-brand-700">
                Xoá bộ lọc
              </Text>
            </Pressable>
          ) : null}
        </AppCard>
      )}
    </StudentPage>
  );
}

const ACTIVE: LearningPlan["status"][] = [
  "ASSIGNED",
  "IN_PROGRESS",
  "NEEDS_ADJUSTMENT",
];
const DONE: LearningPlan["status"][] = [
  "COMPLETED",
  "ACHIEVED",
  "WAITING_REASSESSMENT",
];
const FILTERS = [
  { id: "all", label: "Tất cả" },
  { id: "active", label: "Đang thực hiện" },
  { id: "done", label: "Đã học xong" },
] as const;

const statusTone: Record<LearningPlan["status"], string> = {
  DRAFT: "bg-slate-100 text-muted",
  ASSIGNED: "bg-brand-50 text-brand-700",
  IN_PROGRESS: "bg-brand-50 text-brand-700",
  WAITING_REASSESSMENT: "bg-violet-50 text-violet-700",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  ACHIEVED: "bg-emerald-50 text-emerald-700",
  NEEDS_ADJUSTMENT: "bg-orange-50 text-orange-700",
  CANCELLED: "bg-slate-100 text-muted",
};

function PlanCard({
  plan,
  onPress,
}: {
  plan: LearningPlan;
  onPress: () => void;
}) {
  const tasks = plan.tasks.filter((task) => task.status !== "CANCELLED");
  const done = tasks.filter(
    (task) => task.progress?.status === "COMPLETED",
  ).length;
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const [bg, fg] = statusTone[plan.status].split(" ");
  const overdue =
    !!plan.dueAt &&
    ACTIVE.includes(plan.status) &&
    Date.parse(plan.dueAt) < Date.now();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Mở lộ trình ${plan.title}`}
      onPress={onPress}
    >
      <AppCard className="p-5">
        <View className="flex-row items-center gap-2">
          <View className={`rounded-lg px-2.5 py-1 ${bg}`}>
            <Text variant="label" className={`font-bold ${fg}`}>
              {statusLabels[plan.status]}
            </Text>
          </View>
          {overdue ? (
            <View className="rounded-lg bg-red-50 px-2.5 py-1">
              <Text variant="label" className="font-bold text-red-700">
                Quá hạn
              </Text>
            </View>
          ) : null}
        </View>
        <View className="mt-3 flex-row items-center gap-3">
          <View className="min-w-0 flex-1">
            <Text variant="heading" className="text-xl font-extrabold text-ink" numberOfLines={2}>
              {plan.title}
            </Text>
            {plan.summary ? (
              <Text variant="body" className="mt-1 text-muted" numberOfLines={2}>
                {plan.summary}
              </Text>
            ) : null}
          </View>
          <Icon name="chevron-right" size={24} color={colors.subtle} />
        </View>
        <View className="mt-4">
          <View className="flex-row items-baseline justify-between">
            <Text variant="label" className="font-bold text-ink">
              {done}/{tasks.length} bước
            </Text>
            <Text variant="label" className="font-bold text-brand-700">
              {percent}%
            </Text>
          </View>
          <View className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <View
              className={`h-full rounded-full ${percent === 100 ? "bg-emerald-500" : "bg-brand-500"}`}
              style={{ width: `${percent}%` }}
            />
          </View>
        </View>
        <View className="mt-4 flex-row items-center gap-2">
          <Icon name="calendar" size={18} color={colors.muted} />
          <Text variant="label" className="font-normal text-muted">
            Hạn: {plan.dueAt ? dateLabel(plan.dueAt) : "Không giới hạn"}
          </Text>
        </View>
      </AppCard>
    </Pressable>
  );
}


export function LearningPlanDetailScreen({
  planId,
  onBack,
  onNavigate,
}: {
  planId: string;
  onBack: () => void;
  onNavigate: StudentNavigate;
}) {
  const { accessToken } = useAuth();
  const state = useAsyncData(
    () => studentApi.plan(accessToken!, planId),
    [accessToken, planId],
  );
  const support = useAsyncData(async () => {
    const requests = await studentApi.support(accessToken!, planId);
    await Promise.all(
      requests
        .filter((item) => item.unreadForStudent)
        .map((item) => studentApi.readSupport(accessToken!, planId, item.id)),
    );
    return requests;
  }, [accessToken, planId]);
  const action = useAsyncAction();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState("");
  const plan = state.data;
  const materialIncomplete = plan?.tasks.some(
    (task) =>
      task.kind === "MATERIAL" &&
      task.status !== "CANCELLED" &&
      task.progress?.status !== "COMPLETED",
  );
  async function start(task: LearningTask) {
    if (!plan) return;
    await action.run(async () => {
      const result = await studentApi.startTask(accessToken!, planId, task.id);
      await state.refresh();
      if (task.kind === "PRACTICE" && task.practiceSetId) {
        const practice = await studentApi.practice(
          accessToken!,
          task.practiceSetId,
        );
        onNavigate({
          screen: "practice",
          practiceSetId: practice.id,
          attemptId: practice.attemptId,
          planId,
        });
      } else {
        const route = studentRouteFromUrl(result.actionUrl);
        if (!route) throw new Error("Chưa có nội dung để mở cho bước học này.");
        onNavigate(route);
      }
    });
  }
  function complete(task: LearningTask) {
    Alert.alert(
      "Xác nhận đã đọc xong?",
      "Hãy xác nhận sau khi hoàn thành nội dung tài liệu.",
      [
        { text: "Chưa xong", style: "cancel" },
        {
          text: "Đã đọc xong",
          onPress: () =>
            void action.run(async () => {
              await studentApi.completeMaterial(accessToken!, planId, task.id);
              await state.refresh();
            }),
        },
      ],
    );
  }
  async function send(task: LearningTask) {
    await action.run(async () => {
      await studentApi.difficulty(
        accessToken!,
        planId,
        task.id,
        notes[task.id]?.trim() ?? "",
      );
      setNotes((current) => ({ ...current, [task.id]: "" }));
      setSuccess(task.id);
      await Promise.all([support.refresh(), state.refresh()]);
    });
  }
  return (
    <StudentPage
      title={plan?.title ?? "Chi tiết lộ trình"}
      subtitle={plan?.summary}
      onBack={onBack}
      onRefresh={() => {
        void state.reload();
        void support.reload();
      }}
      refreshing={state.isLoading}
    >
      <ErrorNotice message={action.error} />
      <DataState state={state}>
        {plan ? (
          <>
            <AppCard className="p-5">
              <LabelValue
                label="Trạng thái"
                value={statusLabels[plan.status]}
              />
              <LabelValue
                label="Mục tiêu"
                value={
                  plan.targetAccuracyPercent == null
                    ? "Chưa đặt ngưỡng"
                    : `${plan.targetAccuracyPercent}%`
                }
              />
              <LabelValue
                label="Hạn hoàn thành"
                value={dateLabel(plan.dueAt)}
              />
              <Text variant="label" className="font-normal mt-3 text-muted">
                {plan.successCriteria}
              </Text>
            </AppCard>
            {[...plan.tasks]
              .sort((a, b) => a.order - b.order)
              .map((task) => {
                const thread = support.data
                  ?.filter((item) => item.taskId === task.id)
                  .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
                const locked =
                  plan.objective?.granularity === "MATERIAL" &&
                  task.kind === "PRACTICE" &&
                  materialIncomplete;
                const canAct =
                  task.status === "ASSIGNED" &&
                  ["ASSIGNED", "IN_PROGRESS"].includes(plan.status);
                return (
                  <AppCard key={task.id} className="p-5">
                    <Text variant="caption" className="font-bold text-brand-700">
                      Bước {task.order} ·{" "}
                      {task.kind === "MATERIAL" ? "Đọc tài liệu" : "Luyện tập"}
                      {task.overdue ? " · Quá hạn" : ""}
                    </Text>
                    <Text variant="heading" className="mt-2 font-bold text-ink">
                      {task.title}
                    </Text>
                    <Text variant="label" className="font-normal mt-2 text-muted">
                      {task.description}
                    </Text>
                    <Text variant="label" className="mt-3 font-bold text-muted">
                      {task.status === "CANCELLED"
                        ? "Đã hủy"
                        : task.progress?.status === "COMPLETED"
                          ? "Đã hoàn thành"
                          : task.progress?.status === "IN_PROGRESS"
                            ? "Đang thực hiện"
                            : "Chưa bắt đầu"}
                    </Text>
                    {locked ? (
                      <Text variant="label" className="font-normal mt-3 text-orange-700">
                        Hoàn thành bước đọc tài liệu trước khi làm bài luyện.
                      </Text>
                    ) : null}
                    {canAct ? (
                      <View className="mt-4 gap-3">
                        <AppButton
                          label={
                            task.kind === "MATERIAL"
                              ? "Mở tài liệu"
                              : "Làm bài luyện"
                          }
                          disabled={action.busy || !!locked || !task.actionUrl}
                          onPress={() => void start(task)}
                        />
                        {task.kind === "MATERIAL" &&
                        task.progress?.status !== "COMPLETED" ? (
                          <AppButton
                            variant="secondary"
                            label="Xác nhận đã đọc xong"
                            disabled={
                              action.busy ||
                              !task.progress ||
                              task.progress.status === "NOT_STARTED"
                            }
                            onPress={() => complete(task)}
                          />
                        ) : null}
                      </View>
                    ) : null}
                    {task.status !== "CANCELLED" &&
                    plan.status !== "CANCELLED" ? (
                      <View className="mt-5 gap-3">
                        <Text variant="label" className="font-bold text-ink">
                          Cần giáo viên hỗ trợ?
                        </Text>
                        {thread ? (
                          <SupportThread request={thread} />
                        ) : task.progress?.difficultyNote ? (
                          <Text variant="label" className="font-normal text-muted">
                            Đã báo: {task.progress.difficultyNote}
                          </Text>
                        ) : null}
                        <AppTextField
                          label={
                            thread ? "Gửi thêm nội dung" : "Mô tả khó khăn"
                          }
                          value={notes[task.id] ?? ""}
                          onChangeText={(note) => {
                            setSuccess("");
                            setNotes((current) => ({
                              ...current,
                              [task.id]: note,
                            }));
                          }}
                          maxLength={2000}
                        />
                        <AppButton
                          variant="secondary"
                          label="Gửi yêu cầu hỗ trợ"
                          disabled={action.busy || !notes[task.id]?.trim()}
                          onPress={() => void send(task)}
                        />
                        {success === task.id ? (
                          <Text
                            accessibilityLiveRegion="polite"
                            variant="label" className="font-bold text-emerald-700"
                          >
                            Đã gửi đến giáo viên.
                          </Text>
                        ) : null}
                      </View>
                    ) : null}
                  </AppCard>
                );
              })}
            <ErrorNotice message={support.error} />
            <MaterialStudyPanel plan={plan} onNavigate={onNavigate} />
            <ImprovementPanel planId={planId} onNavigate={onNavigate} />
            {plan.history.length ? (
              <AppCard className="p-5">
                <Text variant="heading" className="font-bold text-ink">
                  Lịch sử cập nhật
                </Text>
                {plan.history.map((entry) => (
                  <Text
                    key={entry.id}
                    variant="label" className="font-normal mt-3 text-muted"
                  >
                    {dateLabel(entry.changedAt)} · {entry.reason}
                  </Text>
                ))}
              </AppCard>
            ) : null}
          </>
        ) : null}
      </DataState>
    </StudentPage>
  );
}
function SupportThread({ request }: { request: LearningSupportRequest }) {
  return (
    <View className="gap-3 rounded-2xl bg-slate-50 p-4">
      <Text variant="caption" className="font-bold text-brand-700">
        {request.status === "RESOLVED"
          ? "Đã xử lý"
          : request.status === "IN_PROGRESS"
            ? "Giáo viên đang xử lý"
            : request.teacherReadAt
              ? "Giáo viên đã xem"
              : "Đã gửi · chờ giáo viên xem"}
      </Text>
      {request.messages.map((message) => (
        <View
          key={message.id}
          className={`rounded-xl p-3 ${message.authorRole === "STUDENT" ? "bg-brand-50" : "bg-white"}`}
        >
          <Text variant="caption" className="font-bold text-brand-700">
            {message.authorRole === "STUDENT" ? "Bạn" : message.authorName}
          </Text>
          <Text variant="label" className="font-normal mt-1 text-ink">
            {message.content}
          </Text>
          <Text variant="caption" className="mt-1 text-subtle">
            {dateLabel(message.createdAt)}
          </Text>
        </View>
      ))}
    </View>
  );
}
function ImprovementPanel({
  planId,
  onNavigate,
}: {
  planId: string;
  onNavigate: StudentNavigate;
}) {
  const { accessToken } = useAuth();
  const state = useAsyncData(
    () => studentApi.improvement(accessToken!, planId),
    [accessToken, planId],
  );
  return (
    <AppCard className="p-5">
      <Text variant="heading" className="font-bold text-ink">
        Đánh giá kết quả theo mục tiêu
      </Text>
      <DataState state={state}>
        {state.data ? (
          <>
            <LabelValue
              label="Mốc ban đầu"
              value={
                state.data.baseline?.accuracy == null
                  ? "Chưa đủ bằng chứng"
                  : `${state.data.baseline.accuracy}%`
              }
            />
            {state.data.baseline?.sourceAttemptId ? (
              <AppButton
                label="Mở bài nguồn"
                variant="secondary"
                onPress={() =>
                  onNavigate({
                    screen: "attempt",
                    attemptId: state.data!.baseline!.sourceAttemptId,
                  })
                }
              />
            ) : null}
            {["AFTER", "RETENTION"].map((phase) => {
              const item = state.data!.reassessments.find(
                (entry) => entry.phase === phase,
              );
              return (
                <View key={phase} className="mt-4 rounded-2xl bg-slate-50 p-4">
                  <Text variant="body" className="font-bold text-ink">
                    {phase === "AFTER" ? "Sau lộ trình" : "Kiểm tra duy trì"}
                  </Text>
                  {item ? (
                    <>
                      <Text variant="label" className="font-normal mt-2 text-muted">
                        Tối thiểu {item.minimumQuestions} câu · hạn{" "}
                        {dateLabel(item.dueAt)}
                      </Text>
                      <AppButton
                        className="mt-3"
                        label="Mở bài đánh giá"
                        onPress={() =>
                          onNavigate({ screen: "exam", examId: item.examId })
                        }
                      />
                      {item.selectedEvidence ? (
                        <AppButton
                          className="mt-3"
                          variant="secondary"
                          label={`Xem bài làm · ${item.selectedEvidence.accuracy ?? "—"}%`}
                          onPress={() =>
                            onNavigate({
                              screen: "attempt",
                              attemptId: item.selectedEvidence!.sourceAttemptId,
                            })
                          }
                        />
                      ) : (
                        <Text variant="label" className="font-normal mt-3 text-muted">
                          {item.candidates.length
                            ? "Đã nộp, chờ giáo viên xác nhận."
                            : "Chưa có bài đã nộp; chưa được tính là 0 điểm."}
                        </Text>
                      )}
                      {item.reviewedAt ? (
                        <>
                          <Text variant="label" className="mt-3 font-bold text-brand-700">
                            {
                              (
                                {
                                  ACHIEVED_TARGET: "Đạt mục tiêu",
                                  IMPROVED_NOT_MET: "Có cải thiện, chưa đạt",
                                  NO_IMPROVEMENT: "Chưa cải thiện",
                                  INSUFFICIENT_EVIDENCE: "Chưa đủ bằng chứng",
                                } as Record<string, string>
                              )[item.computedStatus ?? "INSUFFICIENT_EVIDENCE"]
                            }
                          </Text>
                          <Text variant="label" className="font-normal mt-2 text-muted">
                            Thay đổi:{" "}
                            {item.comparison.deltaPercentagePoints ?? "—"} điểm
                            phần trăm
                          </Text>
                          {item.comparison.reasons.map((reason, i) => (
                            <Text key={i} variant="label" className="font-normal mt-2 text-muted">
                              {reason}
                            </Text>
                          ))}
                          {item.commentary ? (
                            <Text variant="label" className="font-normal mt-2 text-ink">
                              {item.commentary}
                            </Text>
                          ) : null}
                        </>
                      ) : null}
                    </>
                  ) : (
                    <Text variant="label" className="font-normal mt-2 text-muted">
                      Chưa được giao bài đánh giá.
                    </Text>
                  )}
                </View>
              );
            })}
            {state.data.timeline.map((entry, index) => (
              <Text key={index} variant="caption" className="mt-3 text-muted">
                {dateLabel(entry.at)} · {entry.label}
              </Text>
            ))}
          </>
        ) : null}
      </DataState>
    </AppCard>
  );
}

export function MaterialStudyPanel({
  plan,
  onNavigate,
}: {
  plan: LearningPlan;
  onNavigate: StudentNavigate;
}) {
  return plan.materialStudy ? (
    <AppCard className="p-5">
      <Text variant="heading" className="font-bold text-ink">Kiến thức cần ôn</Text>
      <LabelValue
        label="Bài luyện gần nhất / tốt nhất"
        value={`${plan.materialStudy.latestScore ?? "—"}% / ${plan.materialStudy.bestScore ?? "—"}%`}
      />
      <LabelValue
        label="Bài kiểm tra nguồn"
        value={
          plan.materialStudy.baselineExamAccuracy == null
            ? "Chưa có điểm"
            : `${plan.materialStudy.baselineExamAccuracy}%`
        }
      />
      <LabelValue
        label="Ngưỡng hoàn thành"
        value={
          plan.targetAccuracyPercent == null
            ? "Chưa thiết lập"
            : `${plan.targetAccuracyPercent}%`
        }
      />
      <Text variant="caption" className="mt-3 text-muted">
        Điểm bài kiểm tra và bài luyện dùng hai bộ câu khác nhau; đặt cạnh nhau
        để theo dõi quá trình, không xem là phép đo tương đương.
      </Text>
      {plan.materialStudy.practiceScoreChange != null ? (
        <Text variant="label" className="font-normal mt-2 text-muted">
          So với lượt luyện đầu:{" "}
          {plan.materialStudy.practiceScoreChange > 0 ? "+" : ""}
          {plan.materialStudy.practiceScoreChange} điểm phần trăm.
        </Text>
      ) : null}
      {plan.materialStudy.sections.map((section, index) => (
        <View
          key={section.id ?? index}
          className="mt-4 rounded-2xl bg-slate-50 p-4"
        >
          <Text variant="label" className="font-bold text-brand-700">
            {section.title} · trang {section.page}
          </Text>
          <Text variant="label" className="font-normal mt-2 text-ink">
            {section.theory}
          </Text>
          {section.keyPoints.map((point, i) => (
            <Text key={i} variant="label" className="font-normal mt-2 text-muted">
              • {point}
            </Text>
          ))}
          {section.mistakes?.map((mistake, i) => (
            <View key={i} className="mt-3">
              <Text variant="label" className="font-bold text-ink">
                {mistake.content}
              </Text>
              <Text variant="label" className="font-normal mt-1 text-muted">
                Bạn chọn: {mistake.selectedAnswer} · Đáp án:{" "}
                {mistake.correctAnswer}
              </Text>
              <Text variant="label" className="font-normal mt-1 text-muted">
                {mistake.explanation}
              </Text>
            </View>
          ))}
          {section.citations.map((citation, i) => (
            <Text key={i} variant="caption" className="mt-3 text-subtle">
              {citation.documentName}, trang {citation.page}: {citation.excerpt}
            </Text>
          ))}
        </View>
      ))}
      <AppButton
        className="mt-4"
        label="Mở tài liệu nguồn"
        onPress={() =>
          onNavigate({
            screen: "course",
            classId: plan.classId,
            subjectId: plan.subjectId,
            materialId: plan.materialStudy!.materialId,
          })
        }
      />
    </AppCard>
  ) : null;
}
