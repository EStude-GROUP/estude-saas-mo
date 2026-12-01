export type GradeMark = number | "PASS" | "FAIL" | null;
export type GradeEvaluationStatus =
  "NOT_GRADED" | "GRADED" | "MISSING" | "EXCUSED";
export interface GradeMarks {
  regular: GradeMark[];
  midterm: GradeMark;
  final: GradeMark;
}
export interface GradeOutcome {
  average: number | null;
  assessment: "PASS" | "FAIL" | null;
  complete: boolean;
}
export interface GradePolicy {
  assessmentMode: "NUMERIC" | "COMMENT";
  annualPeriods: number;
  specialized: boolean;
}
export interface GradeScope {
  classId: string;
  subjectId: string;
  termId: string;
}
export interface Gradebook extends GradePolicy, GradeScope {
  id: string;
  revision: number;
}
export interface GradeRecord {
  marks: GradeMarks;
  comment: string;
  updatedAt: string;
}
export interface GradebookView {
  book: Gradebook | null;
  requiredRegular: number | null;
  term: { status: string };
  year?: { status: string };
  schoolClass?: { isActive: boolean };
  students: Array<{
    id: string;
    fullName: string;
    accountName: string;
    record: GradeRecord | null;
    outcome: GradeOutcome | null;
  }>;
}

export interface GradeImportPreview {
  revision: number;
  totalRows: number;
  changedRows: number;
  rows: Array<{
    row: number;
    studentId: string;
    fullName: string;
    accountName: string;
    marks: GradeMarks;
    comment: string;
  }>;
  errors: Array<{ row: number; message: string }>;
}
export interface LearningLevel {
  level: "TOT" | "KHA" | "DAT" | "CHUA_DAT" | "INCOMPLETE";
  adjusted: boolean;
}
export interface GradeReport {
  years: Array<{ id: string; name: string; status: string }>;
  terms: Array<{
    id: string;
    name: string;
    academicYearId: string;
    status: string;
  }>;
  classes: Array<{
    id: string;
    name: string;
    code: string;
    academicYearId: string;
  }>;
  results: Array<{
    classId: string;
    academicYearId: string;
    annualLevel: LearningLevel;
    semesterLevels: Array<LearningLevel & { termId: string }>;
    subjects: Array<{
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      annual: GradeOutcome;
      semesters: Array<{
        termId: string;
        displayOrder: number;
        policy: GradePolicy | null;
        marks: GradeMarks | null;
        comment: string;
        updatedAt: string | null;
        outcome: GradeOutcome;
        // The server returns only published activity grades to students/parents.
        items: Array<{
          id: string;
          title: string;
          sourceType: "ASSIGNMENT" | "EXAM" | "MANUAL" | "LEGACY";
          sourceId: string | null;
          maxScore: number;
          officialSlot: string | null;
          evaluationStatus: GradeEvaluationStatus;
          publicationStatus: "PUBLISHED";
          score: number | null;
          assessment: "PASS" | "FAIL" | null;
          sourceAttemptId: string | null;
          publishedAt: string;
        }>;
      }>;
    }>;
  }>;
}

export type StudentGradeReport = GradeReport;

/** Self-study (internal LMS) results, separate from the official gradebook. */
export type AssessmentPurpose =
  | "REGULAR"
  | "PRACTICE"
  | "MOCK_MIDTERM"
  | "MOCK_FINAL"
  | "LEGACY_REVIEW";
export interface InternalResultQuery {
  academicYearId?: string;
  termId?: string;
  classId?: string;
  subjectId?: string;
  page?: number;
  pageSize?: number;
}
export interface InternalResultGroup {
  purpose: AssessmentPurpose;
  publishedCount: number;
  scoredCount: number;
  average: number | null;
  passCount: number;
  failCount: number;
}
export interface InternalResultReport {
  years: Array<{ id: string; name: string; status: string; startsAt: string }>;
  terms: Array<{
    id: string;
    academicYearId: string;
    name: string;
    status: string;
    displayOrder: number;
    startsAt: string;
  }>;
  classes: Array<{
    id: string;
    academicYearId: string;
    name: string;
    code: string;
  }>;
  subjects: Array<{ id: string; name: string }>;
  rows: Array<{
    classId: string;
    academicYearId: string;
    termId: string;
    subjectId: string;
    subjectName: string;
    assignedCount: number;
    completedCount: number;
    completionPercentage: number | null;
    excusedCount: number;
    groups: InternalResultGroup[];
  }>;
  items: Array<{
    id: string;
    classId: string;
    subjectId: string;
    termId: string;
    title: string;
    sourceType: string;
    assessmentPurpose: AssessmentPurpose;
    score: number | null;
    maxScore: number;
    normalizedScore: number | null;
    assessment: string | null;
    evaluationStatus: string;
    publicationStatus: string;
    completed: boolean;
    excused: boolean;
    feedback: string;
    publishedAt: string | null;
    archived: boolean;
  }>;
  pagination: { page: number; pageSize: number; total: number };
  unclassifiedCount: number;
}
