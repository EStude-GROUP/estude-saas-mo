import { ApiError, apiRequest } from "@/lib/api-client";
import type {
  AssignmentAttempt,
  StudentAssignmentDetail,
  SubmissionFile,
} from "@/types/assignment";

export const assignmentApi = {
  list: (accessToken: string, lessonId?: string) =>
    apiRequest<{ assignments: StudentAssignmentDetail[]; serverNow: string }>(
      `/student/assignments${lessonId ? `?lessonId=${encodeURIComponent(lessonId)}` : ""}`,
      { accessToken },
    ),
  history: (accessToken: string) =>
    apiRequest<{ assignments: StudentAssignmentDetail[]; serverNow: string }>(
      "/student/assignments/history",
      { accessToken },
    ),
  detail: (accessToken: string, id: string, history = false) =>
    apiRequest<StudentAssignmentDetail>(
      `/student/assignments/${encodeURIComponent(id)}${history ? "/history" : ""}`,
      { accessToken },
    ),
  submit: (
    accessToken: string,
    id: string,
    payload: {
      textContent?: string;
      fileIds?: string[];
      idempotencyKey: string;
    },
  ) =>
    apiRequest<AssignmentAttempt>(
      `/student/assignments/${encodeURIComponent(id)}/submissions`,
      { accessToken, method: "POST", body: JSON.stringify(payload) },
    ),
  createFileUpload: (
    accessToken: string,
    id: string,
    payload: { fileName: string; contentType: string; fileSize: number },
  ) =>
    apiRequest<{
      file: SubmissionFile;
      uploadUrl: string;
      method: "PUT";
      expiresIn: number;
    }>(`/student/assignments/${encodeURIComponent(id)}/files/upload-url`, {
      accessToken,
      method: "POST",
      body: JSON.stringify(payload),
    }),
  confirmFile: (accessToken: string, id: string) =>
    apiRequest<SubmissionFile>(
      `/student/assignment-files/${encodeURIComponent(id)}/confirm`,
      { accessToken, method: "POST" },
    ),
  fileAccess: (accessToken: string, id: string) =>
    apiRequest<{ url: string; expiresIn: number }>(
      `/assignment-files/${encodeURIComponent(id)}/access`,
      { accessToken },
    ),
};

export async function loadAssignmentDetail(
  accessToken: string,
  id: string,
  history = false,
) {
  if (history) return assignmentApi.detail(accessToken, id, true);
  try {
    return await assignmentApi.detail(accessToken, id);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    return assignmentApi.detail(accessToken, id, true);
  }
}
