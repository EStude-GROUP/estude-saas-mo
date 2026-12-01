import { studyActivityReviewSections } from "@/lib/study-activity-review";
import { useState } from "react";
import { View } from "react-native";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  loadStudentAnalysis,
  studentApi,
} from "@/features/student/api/student-api";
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
import { openDocument } from "@/lib/files";
import type { StudentNavigate } from "@/navigation/student-routes";
import type { StudyAiFeedback } from "@/types/assessment";

const sourceLabels = {
  COURSE_MATERIAL: "Từ học liệu môn học",
  EXTERNAL_KNOWLEDGE: "Kiến thức bổ sung",
  SOURCE_UNAVAILABLE: "Chưa có nguồn học liệu",
};
export function StudyAnalysisScreen({
  attemptId,
  onBack,
  onNavigate,
}: {
  attemptId: string;
  onBack: () => void;
  onNavigate: StudentNavigate;
}) {
  const { accessToken } = useAuth();
  const state = useAsyncData(
    () => loadStudentAnalysis(accessToken!, attemptId),
    [accessToken, attemptId],
  );
  const activity = useAsyncData(
    () => studentApi.activity(accessToken!, attemptId),
    [accessToken, attemptId],
  );
  const plans = useAsyncData(
    () => studentApi.plans(accessToken!),
    [accessToken],
  );
  const [tab, setTab] = useState("analysis");
  const action = useAsyncAction();
  const analysis = state.data;
  const report = analysis?.report;
  const relevantPlans =
    plans.data?.filter(
      (plan) => plan.examId === analysis?.examId && plan.status !== "CANCELLED",
    ) ?? [];
  async function openMaterial(materialId: string) {
    await action.run(async () => {
      const result = await studentApi.openStudyMaterial(
        accessToken!,
        attemptId,
        materialId,
      );
      try {
        await openDocument(result.url);
      } finally {
        await studentApi.closeStudyView(accessToken!, attemptId, result.id);
        await activity.refresh();
      }
    });
  }
  return (
    <StudentPage
      title="Phân tích & ôn tập"
      subtitle={report?.exam.title}
      onBack={onBack}
      onRefresh={() => {
        void state.reload();
        void activity.reload();
      }}
      refreshing={state.isLoading}
    >
      <ErrorNotice message={action.error} />
      <DataState state={state}>
        <Chips
          label="Nội dung ôn tập"
          value={tab}
          onChange={setTab}
          items={[
            { id: "analysis", label: "Phân tích" },
            { id: "theory", label: "Ôn lý thuyết" },
            { id: "practice", label: "Luyện tập" },
            { id: "activity", label: "Quá trình học" },
          ]}
        />
        {report && tab === "analysis" ? (
          <>
            <AppCard className="p-5">
              <Text variant="heading" className="font-extrabold text-ink">
                Tổng quan kết quả
              </Text>
              <Text variant="label" className="font-normal mt-3 text-muted">
                {report.summary}
              </Text>
              <LabelValue
                label="Điểm"
                value={
                  report.performance.score == null
                    ? "Chưa công bố"
                    : `${report.performance.score}/${report.performance.totalPoints}`
                }
              />
              <LabelValue
                label="Câu đúng"
                value={`${report.performance.correctCount}/${report.performance.totalQuestions}`}
              />
              <LabelValue
                label="Độ chính xác"
                value={`${report.performance.accuracy}%`}
              />
              {report.performance.ungradedEssayCount ? (
                <Text variant="label" className="font-normal mt-2 text-orange-700">
                  {report.performance.ungradedEssayCount} câu tự luận chưa được
                  chấm.
                </Text>
              ) : null}
              <Text variant="caption" className="mt-3 text-subtle">
                {report.aiStatus === "READY"
                  ? "Phân tích bằng AI"
                  : report.aiStatus === "SKIPPED_NO_MATERIAL"
                    ? "Chưa có học liệu gắn với bài thi; phân tích dựa trên kết quả đánh giá."
                    : "Phân tích dự phòng"}
              </Text>
              <FeedbackForm attemptId={attemptId} targetKey="SUMMARY" />
            </AppCard>
            {report.topicPerformance.map((topic, i) => (
              <AppCard key={topic.objectiveId ?? i} className="p-5">
                <Text variant="body" className="font-bold text-ink">
                  {topic.topicName}
                </Text>
                <LabelValue
                  label="Đúng / tổng câu"
                  value={`${topic.correctCount}/${topic.totalQuestions}`}
                />
                <LabelValue label="Độ chính xác" value={`${topic.accuracy}%`} />
              </AppCard>
            ))}
            {report.learningProfile?.map((profile, i) => (
              <AppCard key={profile.objectiveId ?? i} className="p-5">
                <Text variant="body" className="font-bold text-ink">
                  {profile.topicName}
                </Text>
                <Text variant="label" className="font-normal mt-2 text-muted">
                  {profile.recommendation}
                </Text>
                <LabelValue
                  label="Độ thành thạo ước tính"
                  value={`${profile.masteryEstimate}%`}
                />
                <LabelValue label="Số mẫu" value={String(profile.sampleSize)} />
                <LabelValue
                  label="Độ chính xác trước đó"
                  value={
                    profile.previousAccuracy == null
                      ? "Chưa có"
                      : `${profile.previousAccuracy}%`
                  }
                />
                <LabelValue
                  label="Xu hướng"
                  value={
                    (
                      {
                        IMPROVING: "Tiến bộ",
                        DECLINING: "Giảm",
                        STABLE: "Ổn định",
                        INSUFFICIENT_DATA: "Chưa đủ dữ liệu",
                      } as Record<string, string>
                    )[profile.trend]
                  }
                />
              </AppCard>
            ))}
            <AppButton
              label="Phân tích lại"
              variant="secondary"
              loading={action.busy}
              onPress={() =>
                void action.run(async () => {
                  await studentApi.createAnalysis(
                    accessToken!,
                    attemptId,
                    true,
                  );
                  await state.refresh();
                })
              }
            />
          </>
        ) : null}
        {report && tab === "theory" ? (
          <>
            {!report.weakAreas.length ? (
              <Text variant="label" className="font-normal text-muted">
                Chưa có nội dung cần củng cố được xác định.
              </Text>
            ) : null}
            {report.weakAreas.map((area) => (
              <AppCard key={area.id} className="p-5">
                <Text variant="caption" className="font-bold text-brand-700">
                  {sourceLabels[area.sourceType]} · Sai {area.missedCount}/
                  {area.totalQuestions}
                </Text>
                <Text variant="heading" className="mt-2 font-bold text-ink">
                  {area.topicName}
                </Text>
                <Text variant="label" className="font-normal mt-3 text-muted">
                  {area.diagnosis}
                </Text>
                {report.reviewStates?.[`AREA:${area.id}:DIAGNOSIS`] ? (
                  <Text variant="caption" className="mt-2 font-bold text-brand-700">
                    Giáo viên:{" "}
                    {
                      (
                        {
                          CONFIRMED: "Đã xác nhận",
                          EDITED: "Đã điều chỉnh",
                          REJECTED: "Không sử dụng",
                        } as Record<string, string>
                      )[
                        report.reviewStates[`AREA:${area.id}:DIAGNOSIS`]
                          .decision
                      ]
                    }
                  </Text>
                ) : null}
                <Text variant="label" className="font-normal mt-4 text-ink">
                  {area.reviewSummary}
                </Text>
                <FeedbackForm
                  attemptId={attemptId}
                  targetKey={`AREA:${area.id}:REVIEW`}
                  label="Phản hồi gợi ý ôn tập"
                />
                {area.keyPoints.map((point, i) => (
                  <Text key={i} variant="label" className="font-normal mt-2 text-muted">
                    • {point}
                  </Text>
                ))}
                {area.sourceReferences.map((source, i) => (
                  <Text key={i} variant="caption" className="mt-3 text-subtle">
                    Nguồn: {source.documentName}, trang {source.page}
                  </Text>
                ))}
                <FeedbackForm
                  attemptId={attemptId}
                  targetKey={`AREA:${area.id}:DIAGNOSIS`}
                  label="Phản hồi phân tích điểm yếu"
                />
              </AppCard>
            ))}
            {report.learningPath.steps.map((step) => (
              <AppCard key={`${step.order}-${step.topicName}`} className="p-5">
                <Text variant="caption" className="font-bold text-brand-700">
                  Bước {step.order} · {step.durationMinutes} phút
                </Text>
                <Text variant="heading" className="mt-2 font-bold text-ink">
                  {step.title}
                </Text>
                <Text variant="label" className="font-normal mt-2 text-muted">
                  {step.objective}
                </Text>
                {step.activities.map((item, i) => (
                  <Text key={i} variant="label" className="font-normal mt-2 text-ink">
                    • {item}
                  </Text>
                ))}
              </AppCard>
            ))}
            {activity.data?.materials.map((material) => (
              <AppButton
                key={material.id}
                variant="secondary"
                label={`Mở ${material.name} · trang ${material.pages.join(", ")}`}
                disabled={action.busy}
                onPress={() => void openMaterial(material.id)}
              />
            ))}
          </>
        ) : null}
        {tab === "practice" ? (
          <>
            {analysis?.practiceSet ? (
              <AppCard className="p-5">
                <Text variant="heading" className="font-bold text-ink">
                  Luyện tập thích ứng
                </Text>
                <Text variant="label" className="font-normal mt-2 text-muted">
                  {analysis.practiceSet.totalQuestions} câu ·{" "}
                  {analysis.practiceSet.status === "SUBMITTED"
                    ? `Kết quả gần nhất: ${analysis.practiceSet.score ?? "—"}%`
                    : "Chưa nộp bài"}
                </Text>
                <AppButton
                  className="mt-4"
                  label="Mở bài luyện"
                  onPress={() =>
                    onNavigate({
                      screen: "practice",
                      practiceSetId: analysis.practiceSet!.id,
                      attemptId,
                    })
                  }
                />
              </AppCard>
            ) : (
              <Text variant="label" className="font-normal text-muted">
                Chưa có bài luyện cho phân tích này.
              </Text>
            )}
            <DataState state={plans}>
              {relevantPlans.map((plan) => (
                <AppCard key={plan.id} className="p-5">
                  <Text variant="body" className="font-bold text-ink">
                    {plan.title}
                  </Text>
                  <Text variant="label" className="font-normal mt-2 text-muted">
                    {plan.summary}
                  </Text>
                  <AppButton
                    className="mt-4"
                    variant="secondary"
                    label="Lộ trình giáo viên giao"
                    onPress={() =>
                      onNavigate({ screen: "plan", planId: plan.id })
                    }
                  />
                </AppCard>
              ))}
            </DataState>
          </>
        ) : null}
        {tab === "activity" ? (
          <DataState state={activity}>
            {activity.data ? (
              <>
                {activity.data.activityReview?.comment ? (
                  <AppCard className="p-5">
                    <Text variant="heading" className="font-bold text-ink">
                      Nhận xét quá trình học
                    </Text>
                    {studyActivityReviewSections(
                      activity.data.activityReview.comment,
                    ).map((section) => (
                      <View key={section.label} className="mt-3">
                        <Text variant="label" className={`font-bold ${section.tone}`}>
                          {section.label}
                        </Text>
                        <Text variant="label" className="font-normal mt-1 text-muted">
                          {section.content}
                        </Text>
                      </View>
                    ))}
                  </AppCard>
                ) : null}
                <Text variant="heading" className="font-bold text-ink">
                  Lịch sử luyện tập
                </Text>
                {activity.data.practice.map((item) => (
                  <AppCard key={item.id} className="p-5">
                    <Text variant="body" className="font-bold text-ink">
                      Lượt {item.attemptNumber} ·{" "}
                      {item.status === "SUBMITTED" ? "Đã nộp" : "Chưa nộp"}
                    </Text>
                    <Text variant="label" className="font-normal mt-2 text-muted">
                      {item.correctCount}/{item.totalQuestions} câu đúng ·{" "}
                      {item.durationSeconds} giây
                    </Text>
                    <Text variant="caption" className="mt-2 text-muted">
                      {dateLabel(item.submittedAt)} ·{" "}
                      {item.assistance === "SYSTEM_HINTS_USED"
                        ? "Có dùng gợi ý"
                        : "Không dùng gợi ý hệ thống"}
                    </Text>
                    {item.status === "SUBMITTED" ? (
                      <AppButton
                        className="mt-3"
                        label="Xem bài làm"
                        variant="secondary"
                        onPress={() =>
                          onNavigate({
                            screen: "practice-result",
                            practiceAttemptId: item.id,
                          })
                        }
                      />
                    ) : null}
                  </AppCard>
                ))}
                <Text variant="heading" className="font-bold text-ink">
                  Học liệu đã mở
                </Text>
                {activity.data.materialViews.map((view) => (
                  <AppCard key={view.id} className="p-4">
                    <Text variant="label" className="font-bold text-ink">
                      {view.materialName}
                    </Text>
                    <Text variant="caption" className="mt-2 text-muted">
                      {dateLabel(view.openedAt)} · {view.activeSeconds} giây
                      được ghi nhận
                    </Text>
                  </AppCard>
                ))}
                {activity.data.analysisHistory?.map((item) => (
                  <AppCard key={item.id} className="p-4">
                    <Text variant="label" className="font-bold text-ink">
                      {item.examTitle}
                    </Text>
                    <Text variant="caption" className="mt-2 text-muted">
                      {dateLabel(item.generatedAt)}
                    </Text>
                    <Text variant="label" className="font-normal mt-2 text-muted">
                      {item.summary}
                    </Text>
                  </AppCard>
                ))}
              </>
            ) : null}
          </DataState>
        ) : null}
      </DataState>
    </StudentPage>
  );
}
export function FeedbackForm({
  attemptId,
  targetKey,
  label = "Phản hồi nội dung AI",
}: {
  attemptId: string;
  targetKey: string;
  label?: string;
}) {
  const { accessToken } = useAuth();
  const action = useAsyncAction();
  const [reason, setReason] = useState<StudyAiFeedback["reason"]>("UNCLEAR");
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <View className="mt-4 gap-3">
      <AppButton
        label={label}
        variant="secondary"
        onPress={() => setOpen((value) => !value)}
      />
      {open ? (
        <>
          <Chips
            label="Lý do phản hồi"
            value={reason}
            onChange={setReason}
            items={[
              { id: "WRONG_KNOWLEDGE", label: "Sai kiến thức" },
              { id: "OUT_OF_SCOPE", label: "Ngoài phạm vi" },
              { id: "INSUFFICIENT_EVIDENCE", label: "Thiếu dẫn chứng" },
              { id: "UNCLEAR", label: "Chưa rõ ràng" },
            ]}
          />
          <AppTextField
            label="Góp ý"
            value={comment}
            onChangeText={setComment}
            maxLength={2000}
          />
          <ErrorNotice message={action.error} />
          <AppButton
            label={sent ? "Đã gửi phản hồi" : "Gửi phản hồi"}
            loading={action.busy}
            disabled={sent}
            onPress={() =>
              void action.run(async () => {
                await studentApi.feedback(accessToken!, attemptId, {
                  targetKey,
                  reason,
                  comment,
                });
                setSent(true);
              })
            }
          />
        </>
      ) : null}
    </View>
  );
}
