import { apiRequest } from "@/lib/api-client";
import type { StudentGradeReport } from "@/types/gradebook";

// Shared with the native GradesScreen through studentApi.grades.
// Authorization and published-only filtering are enforced by the backend.
export const gradebookApi = {
  mine: (accessToken: string) =>
    apiRequest<StudentGradeReport>("/gradebooks/students/me", { accessToken }),
  child: (accessToken: string, studentId: string) =>
    apiRequest<StudentGradeReport>(
      `/gradebooks/students/${encodeURIComponent(studentId)}`,
      { accessToken },
    ),
};
