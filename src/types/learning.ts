import type { User, UserRole } from "@/types/auth";

export type AccentTone = "blue" | "orange" | "green" | "yellow";

export interface Subject {
  id: string;
  code: string;
  name: string;
  vietnameseName?: string | null;
  description?: string;
  isActive?: boolean;
}

export interface SchoolClass {
  id: string;
  code: string;
  name: string;
  academicYearId: string;
  isActive?: boolean;
}

export interface StudentCourse {
  id: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  isActive: boolean;
  teacher: Pick<User, "id" | "fullName" | "accountName" | "avatarUrl">;
  subject: Subject;
  schoolClass: SchoolClass;
}

export interface TeacherAssignedClass extends SchoolClass {
  studentCount: number;
  subjects: Subject[];
}

export interface TeacherManagedStudent {
  id: string;
  fullName: string;
  accountName: string;
  email: string | null;
  avatarUrl: string | null;
  status: "PENDING" | "ACTIVE" | "INACTIVE" | "LOCKED";
  classes: Array<Pick<SchoolClass, "id" | "code" | "name">>;
}

export interface LearningMaterial {
  id: string;
  topicId: string | null;
  teacherId: string;
  originalName: string;
  mimeType: string;
  size: number;
  status: "PENDING" | "READY";
  createdAt: string;
  updatedAt: string;
}

export interface StudentCourseTopic {
  status?: ContentStatus;
  createdBy?: string;
  lessons?: Lesson[];
  id: string;
  name: string;
  description: string;
  sortOrder: number;
  materials: LearningMaterial[];
}

export type ContentStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export interface Lesson {
  id: string;
  topicId: string;
  title: string;
  description: string;
  content: string;
  sortOrder: number;
  status: ContentStatus;
  createdBy: string;
  publishedAt: string | null;
  availableFrom: string | null;
  availableUntil: string | null;
  legacy?: boolean;
  resources: LessonResource[];
}
export interface LessonResource {
  id: string;
  lessonId: string;
  materialId: string | null;
  title: string;
  description?: string;
  type: "FILE" | "PDF" | "DOCUMENT" | "IMAGE" | "VIDEO" | "AUDIO" | "LINK";
  linkUrl: string | null;
  status: ContentStatus;
  sortOrder: number;
  legacy?: boolean;
  material: LearningMaterial | null;
}

export interface StudentCourseDetail extends StudentCourse {
  enrollment: { joinedAt: string };
  academicYear: {
    id: string;
    name: string;
    startsAt: string;
    endsAt: string;
    status: string;
  } | null;
  studentCount: number;
  topics: StudentCourseTopic[];
}

export interface StudentCourseProgress {
  classId: string;
  subjectId: string;
  studentId: string;
  percent: number;
  completedLessons: number;
  requiredLessons: number;
  topics: Array<{
    id: string;
    name: string;
    percent: number;
    completedLessons: number;
    requiredLessons: number;
    lessons: Array<{
      id: string;
      status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
      required: boolean;
      activities: Array<{
        id: string;
        type: "RESOURCE" | "ASSIGNMENT" | "EXAM";
        title: string;
        status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "EXCUSED";
        required: boolean;
        late?: boolean;
      }>;
    }>;
  }>;
}

export interface DashboardMetric {
  key: string;
  label: string;
  value: number;
  helper: string;
  tone: string;
}

export interface DashboardOverview {
  role: Extract<UserRole, "ADMIN" | "TEACHER">;
  academicContext: { academicYear: string | null; term: string | null };
  metrics: DashboardMetric[];
  attention: Array<{
    key: string;
    title: string;
    description: string;
    count: number;
    severity: "info" | "warning" | "critical";
  }>;
  upcomingExams: Array<{
    id: string;
    title: string;
    subjectName: string;
    className: string;
    startsAt: string;
    endsAt: string;
  }>;
}

export type { StudentOverview, StudentExamScore } from "./student-overview";

export type ExamStatus =
  "DRAFT" | "SCHEDULED" | "ONGOING" | "ENDED" | "ARCHIVED";
export type StudentExamStatus =
  "UPCOMING" | "AVAILABLE" | "IN_PROGRESS" | "SUBMITTED" | "ENDED";
export type AttemptStatus = "IN_PROGRESS" | "SUBMITTED";
export type ExamQuestionType =
  "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "ESSAY";

export interface ExamAnswer {
  questionId: string;
  selectedOptionIds: string[];
  essayText: string;
  flagged: boolean;
  clientSequence?: number;
}

export interface ExamQuestionOption {
  id: string;
  label: string;
  text: string;
}

export interface ExamQuestion {
  faultPolicy?: "FULL_CREDIT" | "EXCLUDE";
  type?: ExamQuestionType;
  content?: string;
  options?: ExamQuestionOption[];
  correctOptionIds?: string[];
  questionId: string;
  points: number;
  order: number;
  question?: {
    id: string;
    content: string;
    imageUrl?: string | null;
    imageEnabled?: boolean;
    correctOptionIds?: string[];
    type: ExamQuestionType;
    options: ExamQuestionOption[];
  } | null;
}

export interface ExamAttemptSummary {
  id: string;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
}

export interface Exam {
  canResume?: boolean;
  historyOnly?: boolean;
  hasFinalizedAttempt?: boolean;
  resultStatus?: "UNPUBLISHED" | "PUBLISHED" | null;
  makeupOfExamId?: string | null;
  lessonId?: string | null;
  termId?: string | null;
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  classId: string;
  className: string;
  topicName: string;
  description: string;
  status: ExamStatus;
  studentStatus?: StudentExamStatus;
  currentAttempt?: ExamAttemptSummary | null;
  attemptsUsed?: number;
  attemptsRemaining?: number;
  canStart?: boolean;
  attemptedCount?: number;
  totalPoints: number;
  published: boolean;
  questions: ExamQuestion[];
  settings: {
    startsAt: string;
    endsAt: string;
    durationMinutes: number;
    attemptsAllowed: number;
    showScoreImmediately?: boolean;
    showCorrectAnswers?: boolean;
    answerReleasePolicy?:
      "NEVER" | "AFTER_SUBMIT" | "AFTER_EXAM_END" | "AFTER_RESULT_PUBLISHED";
    passingScore?: number;
  };
  requiresAccessCode?: boolean;
}

export interface ExamAttempt {
  canResume?: boolean;
  historyOnly?: boolean;
  reviewRequired?: boolean;
  questionRecoveryApplied?: boolean;
  maxScore?: number | null;
  autoScoredSubtotal?: number | null;
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
  answers: ExamAnswer[];
  score: number | null;
  correctCount: number | null;
  durationSeconds: number | null;
  examCode: string | null;
  gradingStatus?: "PARTIAL" | "FINALIZED" | null;
  officialResultPublished?: boolean;
  passed?: boolean | null;
  essayFeedback?: Array<{ questionId: string; feedback: string }>;
  teacherReview?: { comment: string; status: "DRAFT" | "PUBLISHED" } | null;
}

export interface ExamAttemptDetail extends ExamAttempt {
  exam: Exam;
}

export type AttendanceStatus =
  "NOT_MARKED" | "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" | "LEAVE";
export interface AttendanceRecord {
  id: string;
  studentId: string;
  sessionDate: string;
  markedAt: string | null;
  status: AttendanceStatus;
  note?: string;
  startTime?: string | null;
  period?: string | null;
  label?: string | null;
  legacy?: boolean;
  studentName?: string;
  class?: { id: string; code: string; name: string } | null;
  subject?: { id: string; name: string } | null;
}
export interface AttendanceSession {
  id: string;
  updatedAt: string;
  slotKey: string;
  sessionDate: string;
  startTime: string | null;
  period: string | null;
  label: string | null;
  status: "DRAFT" | "OPEN" | "FINALIZED";
  reopenedCount: number;
  _count?: { recipients: number; records: number };
}
export interface AttendanceVersion {
  expectedUpdatedAt: string;
  expectedReopenedCount: number;
}
export interface AttendanceSessionDetail {
  session: AttendanceSession;
  students: Array<{
    id: string;
    fullName: string;
    accountName: string;
    status: AttendanceStatus;
    attendance: AttendanceRecord | null;
  }>;
  summary: Record<AttendanceStatus, number>;
}
export interface AttendanceRoster {
  students: Array<
    Pick<User, "id" | "fullName" | "accountName" | "avatarUrl" | "status"> & {
      attendance: AttendanceRecord | null;
    }
  >;
}
export interface PortalNotification {
  actionUrl?: string | null;
  examId?: string | null;
  classId?: string | null;
  subjectId?: string | null;
  id: string;
  senderName: string;
  title: string;
  message: string;
  kind: "CLASS_STUDENTS" | "CLASS_PARENTS" | "SYSTEM";
  createdAt: string;
  readAt: string | null;
}
export interface ParentEngagementOverview {
  attendance: AttendanceRecord[];
  upcomingExams: Array<{
    id: string;
    title: string;
    subjectName: string;
    className: string;
    startsAt: string;
    endsAt: string;
  }>;
  notifications: PortalNotification[];
}

export interface ChatAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
}

export interface ChatMessage {
  id: string;
  classId: string;
  senderId: string;
  content: string;
  createdAt: string;
  sender: Pick<User, "id" | "fullName" | "accountName" | "avatarUrl">;
  attachments?: ChatAttachment[];
}
