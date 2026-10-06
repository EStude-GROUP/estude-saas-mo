export type GradeMark = number | "PASS" | "FAIL" | null;
export type GradeEvaluationStatus = "NOT_GRADED" | "GRADED" | "MISSING" | "EXCUSED";

export interface GradeOutcome {
  average: number | null;
  assessment: "PASS" | "FAIL" | null;
  complete: boolean;
}

export interface StudentGradeReport {
  years: Array<{ id: string; name: string; status: string }>;
  terms: Array<{ id: string; name: string; academicYearId: string; status: string }>;
  classes: Array<{ id: string; name: string; code: string; academicYearId: string }>;
  results: Array<{
    classId: string;
    academicYearId: string;
    annualLevel: { level: string; adjusted: boolean };
    semesterLevels: Array<{ termId: string; level: string; adjusted: boolean }>;
    subjects: Array<{
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      annual: GradeOutcome;
      semesters: Array<{
        termId: string;
        displayOrder: number;
        policy: { assessmentMode: "NUMERIC" | "COMMENT"; annualPeriods: number; specialized: boolean } | null;
        marks: { regular: GradeMark[]; midterm: GradeMark; final: GradeMark } | null;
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
