import { ApiError, apiRequest } from "@/lib/api-client";
import type {
  GradeReport,
  InternalResultQuery,
  InternalResultReport,
} from "@/types/gradebook";
import type {
  LearningPlan,
  LearningTask,
  LearningSupportRequest,
  LearningImprovementProfile,
  StudyAnalysis,
  StudyActivityDashboard,
  StudyAiFeedback,
  StudyPracticeSet,
  StudyPracticeMode,
  StudyPracticeAttempt,
} from "@/types/assessment";

const id = encodeURIComponent;
export const studentApi = {
  grades: (accessToken: string) =>
    apiRequest<GradeReport>("/gradebooks/students/me", { accessToken }),
  internalResults: (accessToken: string, query: InternalResultQuery = {}) => {
    const params = Object.entries(query)
      .filter(([, value]) => value !== undefined && value !== "")
      .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
      .join("&");
    return apiRequest<InternalResultReport>(
      `/gradebooks/students/me/internal-results${params ? `?${params}` : ""}`,
      { accessToken },
    );
  },
  materialUrl: (accessToken: string, materialId: string, download = false) =>
    apiRequest<{ url: string; expiresIn: number }>(
      `/student/materials/${id(materialId)}/${download ? "download" : "preview"}-url`,
      { accessToken },
    ),
  plans: (accessToken: string) =>
    apiRequest<LearningPlan[]>("/learning-plans/me", { accessToken }),
  plan: (accessToken: string, planId: string) =>
    apiRequest<LearningPlan>(`/learning-plans/${id(planId)}`, { accessToken }),
  startTask: (accessToken: string, planId: string, taskId: string) =>
    apiRequest<{ actionUrl: string | null; taskId: string }>(
      `/learning-plans/${id(planId)}/tasks/${id(taskId)}/start`,
      { accessToken, method: "POST" },
    ),
  completeMaterial: (accessToken: string, planId: string, taskId: string) =>
    apiRequest<LearningTask["progress"]>(
      `/learning-plans/${id(planId)}/tasks/${id(taskId)}/complete`,
      { accessToken, method: "POST" },
    ),
  difficulty: (
    accessToken: string,
    planId: string,
    taskId: string,
    note: string,
  ) =>
    apiRequest<LearningSupportRequest>(
      `/learning-plans/${id(planId)}/tasks/${id(taskId)}/difficulty`,
      { accessToken, method: "POST", body: JSON.stringify({ note }) },
    ),
  support: (accessToken: string, planId: string) =>
    apiRequest<LearningSupportRequest[]>(
      `/learning-plans/${id(planId)}/support-requests`,
      { accessToken },
    ),
  readSupport: (accessToken: string, planId: string, requestId: string) =>
    apiRequest<LearningSupportRequest>(
      `/learning-plans/${id(planId)}/support-requests/${id(requestId)}/read`,
      { accessToken, method: "POST" },
    ),
  improvement: (accessToken: string, planId: string) =>
    apiRequest<LearningImprovementProfile>(
      `/learning-plans/${id(planId)}/improvement`,
      { accessToken },
    ),
  analysis: (accessToken: string, attemptId: string) =>
    apiRequest<StudyAnalysis>(
      `/exam-attempts/${id(attemptId)}/study-analysis`,
      { accessToken },
    ),
  createAnalysis: (accessToken: string, attemptId: string, retry = false) =>
    apiRequest<StudyAnalysis>(
      `/exam-attempts/${id(attemptId)}/study-analysis${retry ? "/retry" : ""}`,
      { accessToken, method: "POST" },
    ),
  activity: (accessToken: string, attemptId: string) =>
    apiRequest<StudyActivityDashboard>(
      `/exam-attempts/${id(attemptId)}/study-activity`,
      { accessToken },
    ),
  openStudyMaterial: (
    accessToken: string,
    attemptId: string,
    materialId: string,
  ) =>
    apiRequest<{ id: string; url: string; expiresIn: number }>(
      `/exam-attempts/${id(attemptId)}/study-activity/materials/${id(materialId)}/open`,
      { accessToken, method: "POST" },
    ),
  closeStudyView: (accessToken: string, attemptId: string, viewId: string) =>
    apiRequest(
      `/exam-attempts/${id(attemptId)}/study-activity/views/${id(viewId)}/close`,
      { accessToken, method: "POST", body: JSON.stringify({ visible: false }) },
    ),
  feedback: (
    accessToken: string,
    attemptId: string,
    input: {
      targetKey: string;
      reason: StudyAiFeedback["reason"];
      comment?: string;
    },
  ) =>
    apiRequest<StudyAiFeedback>(
      `/exam-attempts/${id(attemptId)}/study-analysis/feedback`,
      { accessToken, method: "POST", body: JSON.stringify(input) },
    ),
  practice: (accessToken: string, practiceSetId: string) =>
    apiRequest<StudyPracticeSet>(`/study-practice-sets/${id(practiceSetId)}`, {
      accessToken,
    }),
  startPractice: (
    accessToken: string,
    practiceSetId: string,
    attemptId: string,
    mode: StudyPracticeMode,
  ) =>
    apiRequest<StudyPracticeSet>(
      `/study-practice-sets/${id(practiceSetId)}/start`,
      {
        accessToken,
        method: "POST",
        body: JSON.stringify({ attemptId, mode }),
      },
    ),
  submitPractice: (
    accessToken: string,
    practiceSetId: string,
    attemptId: string,
    answers: Array<{ questionId: string; selectedOptionIds: string[] }>,
  ) =>
    apiRequest<StudyPracticeSet>(
      `/study-practice-sets/${id(practiceSetId)}/submit`,
      {
        accessToken,
        method: "POST",
        body: JSON.stringify({ attemptId, answers }),
      },
    ),
  retryPractice: (
    accessToken: string,
    practiceSetId: string,
    attemptId: string,
    practiceType: "WRONG_QUESTIONS" | "SOURCE_REGION",
  ) =>
    apiRequest<StudyPracticeSet>(
      `/study-practice-sets/${id(practiceSetId)}/retry`,
      {
        accessToken,
        method: "POST",
        body: JSON.stringify({ attemptId, practiceType }),
      },
    ),
  hint: (
    accessToken: string,
    practiceSetId: string,
    attemptId: string,
    questionId: string,
  ) =>
    apiRequest<{ questionId: string; message: string }>(
      `/study-practice-sets/${id(practiceSetId)}/questions/${id(questionId)}/hint`,
      { accessToken, method: "POST", body: JSON.stringify({ attemptId }) },
    ),
  practiceResult: (accessToken: string, practiceAttemptId: string) =>
    apiRequest<StudyPracticeAttempt>(
      `/study-practice-attempts/${id(practiceAttemptId)}`,
      { accessToken },
    ),
};

export async function loadStudentAnalysis(
  accessToken: string,
  attemptId: string,
) {
  try {
    return await studentApi.analysis(accessToken, attemptId);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    return studentApi.createAnalysis(accessToken, attemptId);
  }
}
