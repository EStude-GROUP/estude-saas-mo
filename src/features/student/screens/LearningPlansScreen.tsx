import { Alert } from "@/lib/alert";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studentApi } from "@/features/student/api/student-api";
import {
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
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const items =
    state.data?.filter(
      (plan) =>
        plan.title
          .toLocaleLowerCase("vi")
          .includes(query.toLocaleLowerCase("vi")) &&
        (filter === "all" ||
          (filter === "active"
            ? ["ASSIGNED", "IN_PROGRESS", "NEEDS_ADJUSTMENT"].includes(
                plan.status,
              )
            : ["COMPLETED", "ACHIEVED", "WAITING_REASSESSMENT"].includes(
                plan.status,
              ))),
    ) ?? [];
  return (
    <StudentPage
      title="Lộ trình ôn tập"
      subtitle="Các bước ôn tập và mục tiêu do giáo viên giao cho bạn."
      onBack={onBack}
      onRefresh={() => void state.reload()}
      refreshing={state.isLoading}
    >
      <AppTextField
        label="Tìm lộ trình"
        value={query}
        onChangeText={setQuery}
        placeholder="Tên lộ trình"
        icon="search"
      />
      <Chips
        label="Trạng thái"
        value={filter}
        onChange={setFilter}
        items={[
          { id: "all", label: "Tất cả" },
          { id: "active", label: "Đang thực hiện" },
          { id: "done", label: "Đã học xong" },
        ]}
      />
      <DataState state={state} empty={!items.length}>
        {items.map((plan) => (
          <Pressable
            key={plan.id}
            accessibilityRole="button"
            onPress={() => onNavigate({ screen: "plan", planId: plan.id })}
          >
            <AppCard className="p-5">
              <Text variant="caption" className="font-bold text-brand-700">
                {statusLabels[plan.status]}
              </Text>
              <Text variant="heading" className="mt-2 font-bold text-ink">
                {plan.title}
              </Text>
              <Text variant="label" className="font-normal mt-2 text-muted">
                {plan.summary}
              </Text>
              <LabelValue
                label="Tiến độ"
                value={`${plan.tasks.filter((task) => task.progress?.status === "COMPLETED").length}/${plan.tasks.filter((task) => task.status !== "CANCELLED").length} bước`}
              />
              <LabelValue
                label="Hạn hoàn thành"
                value={dateLabel(plan.dueAt)}
              />
              <Text variant="label" className="mt-3 font-bold text-brand-700">
                Mở lộ trình →
              </Text>
            </AppCard>
          </Pressable>
        ))}
      </DataState>
    </StudentPage>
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
