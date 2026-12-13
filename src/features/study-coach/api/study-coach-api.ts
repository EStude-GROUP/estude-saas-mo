import { ApiError, apiRequest } from "@/lib/api-client";
import type {
  ConceptMasteryState,
  ConceptMasteryResult,
  InsightScope,
  LearningInsight,
  StudyCoachCapabilities,
  StudyCoachFlashcardQueue,
  StudyCoachGenerationJob,
  StudyCoachKnowledgeMap,
  StudyCoachMaterial,
  StudyCoachMaterialPage,
  StudyCoachQuizAnswerResult,
  StudyCoachQuizResult,
  StudyCoachQuizState,
  StudyCoachQuizSummary,
  StudyCoachSubject,
  StudyCoachUploadSession,
} from "@/types/study-coach";
import { Platform } from "react-native";
import type {
  StudyCoachQuizHistoryItem,
  StudyCoachQuizExport,
} from "@/types/study-coach";
import { File, UploadType } from "expo-file-system";

interface UploadableDocument {
  uri: string;
}

async function uploadPdfToAuthorizedUrl(
  session: Pick<StudyCoachUploadSession, "uploadUrl" | "method">,
  document: UploadableDocument,
): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    if (Platform.OS === "web") {
      const blob = await (await fetch(document.uri)).blob();
      const response = await fetch(session.uploadUrl, {
        method: session.method,
        headers: { "Content-Type": "application/pdf" },
        body: blob,
        signal: controller.signal,
      });
      if (!response.ok)
        throw new ApiError(
          "Không thể tải tệp lên kho lưu trữ.",
          response.status,
        );
      return;
    }
    const response = await new File(document.uri).upload(session.uploadUrl, {
      httpMethod: session.method,
      uploadType: UploadType.BINARY_CONTENT,
      headers: { "Content-Type": "application/pdf" },
      signal: controller.signal,
    });
    if (response.status < 200 || response.status >= 300) {
      throw new ApiError(
        response.status === 403
          ? "Phiên tải lên đã hết hạn. Vui lòng chọn lại tài liệu."
          : "Không thể tải tệp lên kho lưu trữ.",
        response.status,
      );
    }
  } catch (cause) {
    if (cause instanceof ApiError) throw cause;
    throw new ApiError("Không thể tải tệp lên. Hãy kiểm tra kết nối mạng.", 0);
  } finally {
    clearTimeout(timeout);
  }
}

export const studyCoachApi = {
  getPracticeGeneration: (accessToken: string, materialId: string) =>
    apiRequest<StudyCoachGenerationJob | null>(`/study-coach/materials/${encodeURIComponent(materialId)}/practice-generation`, { accessToken }),
  generatePractice: (accessToken: string, materialId: string, kind: "FLASHCARDS" | "QUESTIONS") =>
    apiRequest<StudyCoachGenerationJob>(`/study-coach/materials/${encodeURIComponent(materialId)}/practice-generation`, { accessToken, method: "POST", body: JSON.stringify({ kind }) }),
  getAllMaterials: async (accessToken: string) => {
    const first = await studyCoachApi.getMaterials(accessToken, 1, 100);
    const items = [...first.items];
    for (let page = 2; page <= first.meta.totalPages; page++)
      items.push(
        ...(await studyCoachApi.getMaterials(accessToken, page, 100)).items,
      );
    return { ...first, items };
  },
  deleteMaterial: (accessToken: string, materialId: string) =>
    apiRequest(`/study-coach/materials/${encodeURIComponent(materialId)}`, {
      accessToken,
      method: "DELETE",
    }),
  getCapabilities: (accessToken: string) =>
    apiRequest<StudyCoachCapabilities>("/study-coach/capabilities", {
      accessToken,
    }),
  getSubjects: (accessToken: string) =>
    apiRequest<StudyCoachSubject[]>("/subjects?limit=100", { accessToken }),
  getMaterials: (accessToken: string, page = 1, limit = 20) =>
    apiRequest<StudyCoachMaterialPage>(
      `/study-coach/materials?page=${page}&limit=${limit}`,
      { accessToken },
    ),
  getMaterial: (accessToken: string, materialId: string) =>
    apiRequest<StudyCoachMaterial>(
      `/study-coach/materials/${encodeURIComponent(materialId)}`,
      { accessToken },
    ),
  getKnowledgeMap: (accessToken: string, materialId: string) =>
    apiRequest<StudyCoachKnowledgeMap>(
      `/study-coach/materials/${encodeURIComponent(materialId)}/knowledge-map`,
      { accessToken },
    ),
  createMaterialUpload: (
    accessToken: string,
    input: {
      fileName: string;
      contentType: "application/pdf";
      fileSize: number;
      subjectId: string;
    },
  ) =>
    apiRequest<StudyCoachUploadSession>("/study-coach/materials/upload-url", {
      accessToken,
      method: "POST",
      body: JSON.stringify(input),
    }),
  uploadMaterialToAuthorizedUrl: uploadPdfToAuthorizedUrl,
  confirmMaterialUpload: (accessToken: string, materialId: string) =>
    apiRequest<StudyCoachMaterial>(
      `/study-coach/materials/${encodeURIComponent(materialId)}/confirm`,
      {
        accessToken,
        method: "POST",
      },
    ),
  processMaterial: (accessToken: string, materialId: string) =>
    apiRequest<StudyCoachGenerationJob>(
      `/study-coach/materials/${encodeURIComponent(materialId)}/process`,
      {
        accessToken,
        method: "POST",
      },
    ),
  cancelMaterial: (accessToken: string, materialId: string) =>
    apiRequest<StudyCoachGenerationJob>(
      `/study-coach/materials/${encodeURIComponent(materialId)}/cancel`,
      {
        accessToken,
        method: "POST",
      },
    ),
  getFlashcard: (accessToken: string, id: string) =>
    apiRequest<StudyCoachFlashcardQueue["cards"][number]>(`/study-coach/flashcards/${encodeURIComponent(id)}`, { accessToken }),
  getFlashcardQueue: (
    accessToken: string,
    documentId?: string,
    mode: "DUE" | "ALL" = "DUE",
  ) =>
    apiRequest<StudyCoachFlashcardQueue>(
      `/study-coach/flashcards/due?mode=${mode}${documentId ? `&documentId=${encodeURIComponent(documentId)}` : ""}`,
      {
        accessToken,
      },
    ),
  completeFlashcardSession: (
    accessToken: string,
    payload: {
      documentId: string;
      reviewedCardCount: number;
      mode: "DUE" | "ALL";
      clientEventId: string;
    },
  ) =>
    apiRequest("/study-coach/flashcards/sessions/complete", {
      accessToken,
      method: "POST",
      body: JSON.stringify(payload),
    }),
  quizHistory: (accessToken: string, documentId?: string) =>
    apiRequest<{ items: StudyCoachQuizHistoryItem[]; total: number }>(
      `/study-coach/quizzes/history${documentId ? `?documentId=${encodeURIComponent(documentId)}` : ""}`,
      { accessToken },
    ),
  quizExport: (accessToken: string, examId: string) =>
    apiRequest<StudyCoachQuizExport>(
      `/study-coach/quizzes/${encodeURIComponent(examId)}/export`,
      { accessToken },
    ),
  reviewFlashcard: (
    accessToken: string,
    flashcardId: string,
    rating: 1 | 2 | 3 | 4,
    clientEventId: string,
  ) =>
    apiRequest(
      `/study-coach/flashcards/${encodeURIComponent(flashcardId)}/review`,
      {
        accessToken,
        method: "POST",
        body: JSON.stringify({ rating, clientEventId }),
      },
    ),
  getQuizzes: (accessToken: string, documentId?: string) =>
    apiRequest<{ items: StudyCoachQuizSummary[]; total: number }>(
      `/study-coach/quizzes${documentId ? `?documentId=${encodeURIComponent(documentId)}` : ""}`,
      { accessToken },
    ),
  startQuiz: (accessToken: string, examId: string, clientEventId: string) =>
    apiRequest<StudyCoachQuizState>(
      `/study-coach/quizzes/${encodeURIComponent(examId)}/start`,
      { accessToken, method: "POST", body: JSON.stringify({ clientEventId }) },
    ),
  getQuizAttempt: (accessToken: string, attemptId: string) =>
    apiRequest<StudyCoachQuizState>(
      `/study-coach/quizzes/attempts/${encodeURIComponent(attemptId)}`,
      { accessToken },
    ),
  submitQuizAnswer: (
    accessToken: string,
    attemptId: string,
    questionId: string,
    selectedOptionIndexes: number[],
    clientEventId: string,
    textAnswer?: string,
  ) =>
    apiRequest<StudyCoachQuizAnswerResult>(
      `/study-coach/quizzes/attempts/${encodeURIComponent(attemptId)}/answers`,
      {
        accessToken,
        method: "POST",
        body: JSON.stringify({
          questionId,
          ...(textAnswer ? { textAnswer } : { selectedOptionIndexes }),
          clientEventId,
        }),
      },
    ),
  submitQuiz: (accessToken: string, attemptId: string, clientEventId: string) =>
    apiRequest<StudyCoachQuizResult>(
      `/study-coach/quizzes/attempts/${encodeURIComponent(attemptId)}/submit`,
      { accessToken, method: "POST", body: JSON.stringify({ clientEventId }) },
    ),
  getMastery: (
    accessToken: string,
    state?: ConceptMasteryState,
    documentId?: string,
  ) => {
    const params = new URLSearchParams();
    if (state) params.set("state", state);
    if (documentId) params.set("documentId", documentId);
    return apiRequest<ConceptMasteryResult>(
      `/study-coach/mastery${params.size ? `?${params.toString()}` : ""}`,
      { accessToken },
    );
  },
  getInsights: (
    accessToken: string,
    scope: InsightScope = "STUDENT",
    language: "vi" | "en" = "vi",
    documentId?: string,
  ) => {
    const params = new URLSearchParams({ scope, language });
    if (documentId) params.set("documentId", documentId);
    return apiRequest<{ items: LearningInsight[]; total: number }>(
      `/study-coach/insights?${params.toString()}`,
      { accessToken },
    );
  },
  generateInsight: (
    accessToken: string,
    scope: InsightScope = "STUDENT",
    language: "vi" | "en" = "vi",
    documentId?: string,
  ) =>
    apiRequest<LearningInsight>("/study-coach/insights/generate", {
      accessToken,
      method: "POST",
      body: JSON.stringify({
        scope,
        language,
        ...(documentId ? { documentId } : {}),
      }),
    }),
};
