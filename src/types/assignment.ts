export type AssignmentState =
  | "NOT_SUBMITTED"
  | "MISSING"
  | "EXCUSED"
  | "WAITING_FOR_GRADING"
  | "GRADED_DRAFT"
  | "RETURNED";
export interface SubmissionFile {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  status: "PENDING" | "READY";
}
export interface AssignmentAttempt {
  id: string;
  assignmentId: string;
  studentId: string;
  attemptNumber: number;
  submittedAt: string;
  isLate: boolean;
  status: "WAITING_FOR_GRADING" | "GRADED_DRAFT" | "RETURNED";
  textContent: string;
  files: SubmissionFile[];
  maxScore: number;
  score: number | null;
  feedback: string;
  returnedAt: string | null;
}
export interface StudentAssignmentDetail {
  assignment: {
    id: string;
    lessonId: string;
    termId: string;
    title: string;
    description: string;
    instructions: string;
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED" | "HISTORY";
    maxScore: number;
    submissionType: "TEXT" | "FILE" | "TEXT_AND_FILE";
    availableFrom: string | null;
    dueAt: string | null;
    cutoffAt: string | null;
    allowResubmit: boolean;
    maxAttempts: number | null;
    allowLateSubmission: boolean;
  };
  state: AssignmentState;
  serverNow: string;
  canSubmit: boolean;
  historyOnly: boolean;
  window: "NOT_OPEN" | "ON_TIME" | "LATE" | "CLOSED";
  attempts: AssignmentAttempt[];
  recipient: {
    assignedAt: string;
    excusedAt: string | null;
    excuseReason: string;
  };
}
