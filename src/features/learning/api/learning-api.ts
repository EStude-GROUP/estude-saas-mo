import { apiRequest } from "@/lib/api-client";
import type {
  ChatMessage,
  DashboardOverview,
  Exam,
  ExamAnswer,
  ExamAttempt,
  ExamAttemptDetail,
  StudentCourse,
  StudentCourseProgress,
  StudentCourseDetail,
  StudentOverview,
  TeacherAssignedClass,
  TeacherManagedStudent,
  SchoolClass,
  AttendanceRecord,
  AttendanceSession,
  AttendanceSessionDetail,
  AttendanceVersion,
  AttendanceStatus,
  ParentEngagementOverview,
  PortalNotification,
} from "@/types/learning";
import type { User } from "@/types/auth";

export const learningApi = {
  getDashboard: (accessToken: string) => apiRequest<DashboardOverview>("/dashboard/overview", { accessToken }),
  getStudentOverview: (accessToken: string) => apiRequest<StudentOverview>("/users/me/student-overview", { accessToken }),
  getStudentCourses: (accessToken: string) => apiRequest<StudentCourse[]>("/student/courses", { accessToken }),
  getStudentCourse: (accessToken: string, classId: string, subjectId: string) =>
    apiRequest<StudentCourseDetail>(`/student/courses/${encodeURIComponent(classId)}/${encodeURIComponent(subjectId)}`, { accessToken }),
  getStudentCourseProgress: (accessToken: string, classId: string, subjectId: string) =>
    apiRequest<StudentCourseProgress>(`/student/courses/${encodeURIComponent(classId)}/${encodeURIComponent(subjectId)}/progress`, { accessToken }),
  completeEmptyLesson: (accessToken: string, lessonId: string) =>
    apiRequest(`/student/lessons/${encodeURIComponent(lessonId)}/complete`, { accessToken, method: 'POST' }),
  getTeacherClasses: (accessToken: string) => apiRequest<TeacherAssignedClass[]>("/teacher/assigned-classes", { accessToken }),
  getResourceAccess: (accessToken: string, resourceId: string) => apiRequest<{ url: string; kind: 'FILE' | 'LINK'; expiresIn: number }>(`/student/lesson-resources/${encodeURIComponent(resourceId)}/access`, { accessToken }),
  getMaterialPreview: (accessToken: string, materialId: string) => apiRequest<{ url: string; expiresIn: number }>(`/student/materials/${encodeURIComponent(materialId)}/preview-url`, { accessToken }),
  getTeacherStudents: (accessToken: string) => apiRequest<TeacherManagedStudent[]>("/teacher/students", { accessToken }),
  getClasses: (accessToken: string) => apiRequest<SchoolClass[]>("/classes", { accessToken }),
  getChildren: (accessToken: string) => apiRequest<User[]>("/users/me/children", { accessToken }),
  getExams: (accessToken: string) => apiRequest<Exam[]>("/exams", { accessToken }),
  getExam: (accessToken: string, examId: string) =>
    apiRequest<Exam>(`/exams/${encodeURIComponent(examId)}`, { accessToken }),
  startExam: (accessToken: string, examId: string, accessCode?: string) =>
    apiRequest<ExamAttempt>(`/exams/${encodeURIComponent(examId)}/attempts`, {
      accessToken,
      method: "POST",
      body: JSON.stringify(accessCode ? { accessCode } : {}),
    }),
  getExamAttempt: (accessToken: string, attemptId: string) =>
    apiRequest<ExamAttemptDetail>(`/exam-attempts/${encodeURIComponent(attemptId)}`, {
      accessToken,
    }),
  saveExamAnswer: (accessToken: string, attemptId: string, answer: ExamAnswer) =>
    apiRequest<ExamAttempt>(`/exam-attempts/${encodeURIComponent(attemptId)}/answer`, {
      accessToken,
      method: "PATCH",
      body: JSON.stringify(answer),
    }),
  submitExam: (accessToken: string, attemptId: string, answers: ExamAnswer[]) =>
    apiRequest<ExamAttempt>(`/exam-attempts/${encodeURIComponent(attemptId)}/submit`, {
      accessToken,
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
  getChatMessages: (accessToken: string, classId: string) =>
    apiRequest<ChatMessage[]>(`/classes/${encodeURIComponent(classId)}/chat/messages`, { accessToken }),
  getMyAttendance: (accessToken: string) => apiRequest<AttendanceRecord[]>("/attendance/me", { accessToken }),
  getAttendanceSessions: (accessToken: string, classId: string, subjectId: string, date: string) => apiRequest<AttendanceSession[]>(`/attendance/classes/${encodeURIComponent(classId)}/sessions?subjectId=${encodeURIComponent(subjectId)}&date=${encodeURIComponent(date)}`, { accessToken }),
  createAttendanceSession: (accessToken: string, classId: string, subjectId: string, date: string) => apiRequest<AttendanceSession>(`/attendance/classes/${encodeURIComponent(classId)}/sessions`, { accessToken, method: "POST", body: JSON.stringify({ subjectId, date }) }),
  getAttendanceSession: (accessToken: string, id: string) => apiRequest<AttendanceSessionDetail>(`/attendance/sessions/${encodeURIComponent(id)}`, { accessToken }),
  saveAttendanceMarks: (accessToken: string, id: string, records: Array<{ studentId: string; status: AttendanceStatus; note?: string }>, version: AttendanceVersion, reason?: string) => apiRequest<{ updatedAt: string; reopenedCount: number }>(`/attendance/sessions/${encodeURIComponent(id)}/records`, { accessToken, method: "PUT", body: JSON.stringify({ records, reason, ...version }) }),
  finalizeAttendanceSession: (accessToken: string, id: string, version: AttendanceVersion) => apiRequest(`/attendance/sessions/${encodeURIComponent(id)}/finalize`, { accessToken, method: "POST", body: JSON.stringify(version) }),
  reopenAttendanceSession: (accessToken: string, id: string, reason: string, version: AttendanceVersion) => apiRequest(`/attendance/sessions/${encodeURIComponent(id)}/reopen`, { accessToken, method: "POST", body: JSON.stringify({ reason, ...version }) }),
  getNotifications: (accessToken: string) => apiRequest<PortalNotification[]>("/notifications/me", { accessToken }),
  markNotificationRead: (accessToken: string, id: string) => apiRequest(`/notifications/${encodeURIComponent(id)}/read`, { accessToken, method: "PATCH" }),
  sendClassNotification: (accessToken: string, payload: { classId: string; subjectId: string; audience: "STUDENTS" | "PARENTS"; title: string; message: string }) => apiRequest<{ recipientCount: number }>("/notifications/class", { accessToken, method: "POST", body: JSON.stringify(payload) }),
  getParentEngagementOverview: (accessToken: string) => apiRequest<ParentEngagementOverview>("/parent/overview", { accessToken }),
};
