export type StudyCoachMaterialLifecycle =
  | "UPLOAD_PENDING"
  | "READY_TO_PROCESS"
  | "PROCESSING"
  | "CANCELLED"
  | "READY"
  | "FAILED"
  | "UNAVAILABLE";
export interface StudyCoachMaterial {
  id: string;
  title: string;
  mimeType: string;
  size: number;
  uploadStatus: "PENDING" | "READY";
  processingStatus:
    "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED";
  lifecycle: StudyCoachMaterialLifecycle;
  version: number;
  pageCount: number | null;
  readyForStudy: boolean;
  generation: {
    jobId: string;
    status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED";
    version: number;
    updatedAt: string;
  } | null;
  failureCode: string | null;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface StudyCoachMaterialPage {
  items: StudyCoachMaterial[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}
export interface StudyCoachSubject {
  id: string;
  code: string;
  name: string;
  vietnameseName?: string | null;
  isActive?: boolean;
}
export interface StudyCoachUploadSession {
  material: {
    id: string;
    title: string;
    mimeType: string;
    size: number;
    uploadStatus: "PENDING" | "READY";
    processingStatus:
      "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED" | null;
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  uploadUrl: string;
  method: "PUT";
  expiresIn: number;
}
export interface StudyCoachGenerationJob {
  practiceKind?: "" | "FLASHCARDS" | "QUESTIONS";
  jobId: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED";
  documentId: string;
  contentVersion: number;
  generationVersion: number;
  errorCode: string | null;
  retryable: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}
export interface StudyCoachCapabilities {
  processing: { enabled: boolean };
  materials: { enabled: boolean };
  knowledgeMap: { enabled: boolean };
  flashcards: { enabled: boolean };
  quiz: { enabled: boolean };
  mastery: { enabled: boolean };
  adaptiveLearning: { enabled: boolean };
  insights: { enabled: boolean };
}
export type KnowledgeRelationType =
  "PREREQUISITE" | "PART_OF" | "RELATED_TO" | "CAUSES" | "CONTRASTS";
export interface StudyCoachKnowledgeMap {
  materialId: string;
  materialTitle: string;
  mapId: string;
  title: string;
  summary: string;
  version: number;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  topics: Array<{
    id: string;
    stableKey: string;
    parentTopicId: string | null;
    title: string;
    summary: string;
    order: number;
    concepts: Array<{
      id: string;
      stableKey: string;
      title: string;
      definition: string;
      importance: "CORE" | "SUPPORTING";
    }>;
  }>;
  relations: Array<{
    id: string;
    fromConceptId: string;
    toConceptId: string;
    type: KnowledgeRelationType;
  }>;
  updatedAt: string;
}

export interface StudyCoachFlashcard {
  id: string;
  document: { id: string; name: string };
  concept: { id: string; title: string };
  front: string;
  back: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  sourceReferences: Array<{
    pageNumber: number | null;
    section: string | null;
    excerpt: string;
  }>;
  queueKind: "DUE" | "NEW";
}

export interface StudyCoachFlashcardQueue {
  cards: StudyCoachFlashcard[];
  actualSize: number;
  dueCount: number;
  newCount: number;
  totalAvailable: number;
  asOf: string;
}

export type StudyCoachQuizQuestionType =
  "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "FILL_BLANK";
export interface StudyCoachQuizSummary {
  id: string;
  title: string;
  description: string;
  subject: { id: string; name: string };
  document: { id: string; name: string };
  availableQuestionCount: number;
  activeAttemptId: string | null;
}
export interface StudyCoachQuizQuestion {
  questionId: string;
  order: number;
  type: StudyCoachQuizQuestionType;
  content: string;
  options: Array<{ id: string; label: string; text: string }>;
  score: 1;
  maxScore: 1;
  conceptIds: string[];
  sourceReferences: unknown[];
  difficulty: string;
  answerState: "ANSWERED" | "UNANSWERED";
}
export interface StudyCoachQuizAnswer {
  questionId: string;
  selectedOptionIndexes: number[];
  textAnswer: string | null;
  answeredAt: string;
  responseTimeMs: number;
}
export interface StudyCoachQuizAttempt {
  attemptId: string;
  examId: string;
  status: "IN_PROGRESS";
  title: string;
  documentId: string;
  startedAt: string;
  totalQuestions: number;
  answeredCount: number;
  unansweredCount: number;
  currentQuestionIndex: number;
  questions: StudyCoachQuizQuestion[];
  answers: StudyCoachQuizAnswer[];
}
export interface StudyCoachQuizAnswerResult extends StudyCoachQuizAnswer {
  attemptId: string;
  examId: string;
  idempotentReplay: boolean;
  progress: { answeredCount: number; totalQuestions: number };
}
export interface StudyCoachQuizResult {
  attemptId: string;
  examId: string;
  status: "SUBMITTED";
  title: string;
  submittedAt: string;
  durationSeconds: number;
  idempotentReplay: boolean;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  percentage: number;
  score: number;
  maxScore: number;
  questions: Array<{
    questionId: string;
    order: number;
    isCorrect: boolean;
    selectedOptionIndexes: number[];
    textAnswer: string | null;
    correctAnswers: string[];
    correctOptionIndexes?: number[];
    explanation?: string;
    answerFeedback?: string;
    sourceReferences?: StudyCoachFlashcard["sourceReferences"];
    score: number;
    maxScore: 1;
    type: StudyCoachQuizQuestionType;
    content: string;
    options: Array<{ id: string; label: string; text: string }>;
    conceptIds: string[];
  }>;
}
export type StudyCoachQuizState = StudyCoachQuizAttempt | StudyCoachQuizResult;

export type ConceptMasteryState =
  "NEW" | "NEEDS_SUPPORT" | "DEVELOPING" | "PROFICIENT" | "STRONG";
export type AdaptiveDifficulty = "EASY" | "MEDIUM" | "HARD";
export interface ConceptMasteryView {
  conceptId: string;
  conceptName: string;
  topicId: string;
  documentId: string;
  masteryScore: number;
  evidenceCount: number;
  correctEvidence: number;
  incorrectEvidence: number;
  state: ConceptMasteryState;
  targetDifficulty: AdaptiveDifficulty;
  updatedAt: string;
}
export interface StudyCoachLearningActivity {
  flashcardReviewCount: number;
  quizAnswerCount: number;
  flashcardSessionCount: number;
  quizCompletionCount: number;
  totalCompletedSessions: number;
  totalActivityCount: number;
}
export interface ConceptMasteryResult {
  items: ConceptMasteryView[];
  total: number;
  activity?: StudyCoachLearningActivity;
  policy?: { minimumEvidenceRequired: number };
}
export type InsightScope = "DOCUMENT" | "STUDENT";
export type InsightActionType = "LEARN" | "PRACTICE" | "REVIEW" | "CHALLENGE";
export interface LearningInsight {
  id: string;
  scope: InsightScope;
  documentId: string | null;
  language: "vi" | "en";
  status: "PROCESSING" | "COMPLETED" | "FAILED";
  source: "AI" | "FALLBACK" | "INSUFFICIENT_DATA";
  isFresh: boolean;
  generatedAt: string;
  errorCode: string | null;
  summary: string;
  strengths: Array<ConceptMasteryView & { reason: string }>;
  weakAreas: Array<ConceptMasteryView & { reason: string }>;
  progress: Array<
    ConceptMasteryView & {
      direction: "IMPROVING" | "STABLE" | "DECLINING";
      reason: string;
    }
  >;
  nextActions: Array<
    ConceptMasteryView & {
      actionType: InsightActionType;
      reason: string;
      priority: number;
    }
  >;
  mastery: ConceptMasteryView[];
  quiz: {
    answeredCount: number;
    correctCount: number;
    incorrectCount: number;
    accuracy: number | null;
  } & Record<string, unknown>;
  flashcards: { reviewCount: number } & Record<string, unknown>;
}

export interface StudyCoachQuizHistoryItem {
  attemptId: string;
  examId: string;
  title: string;
  document: { id: string; name: string };
  submittedAt: string;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  percentage: number;
  durationSeconds: number;
}
export interface StudyCoachQuizExport {
  examId: string;
  title: string;
  documentId: string;
  exportedAt: string;
  questions: Array<Omit<StudyCoachQuizQuestion, "answerState">>;
}
