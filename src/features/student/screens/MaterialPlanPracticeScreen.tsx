import { useAuth } from "@/features/auth/context/AuthContext";
import { studentApi } from "@/features/student/api/student-api";
import {
  StudentPage,
  DataState,
} from "@/features/student/components/StudentUI";
import { useAsyncData } from "@/hooks/useAsyncData";
import { PracticeScreen } from "./PracticeScreen";
import type { StudentNavigate } from "@/navigation/student-routes";
export function MaterialPlanPracticeScreen({
  planId,
  onBack,
  onNavigate,
}: {
  planId: string;
  onBack: () => void;
  onNavigate: StudentNavigate;
}) {
  const { accessToken } = useAuth();
  const state = useAsyncData(async () => {
    const plan = await studentApi.plan(accessToken!, planId);
    const task = plan.tasks.find(
      (item) => item.kind === "PRACTICE" && item.status !== "CANCELLED",
    );
    if (plan.objective?.granularity !== "MATERIAL" || !task?.practiceSetId)
      throw new Error("Lộ trình chưa có bài luyện theo tài liệu.");
    return studentApi.practice(accessToken!, task.practiceSetId);
  }, [accessToken, planId]);
  if (state.data && !state.isLoading && !state.error)
    return (
      <PracticeScreen
        practiceSetId={state.data.id}
        attemptId={state.data.attemptId}
        planId={planId}
        onBack={onBack}
        onNavigate={onNavigate}
      />
    );
  return (
    <StudentPage title="Bài luyện theo tài liệu" onBack={onBack}>
      <DataState state={state}>{null}</DataState>
    </StudentPage>
  );
}
