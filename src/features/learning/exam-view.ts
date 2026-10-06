import type {
  Exam,
  ExamAnswer,
  ExamAttemptDetail,
  ExamQuestion,
} from "@/types/learning";
export function canStartStudentExam(exam: Exam) {
  return (
    !exam.historyOnly &&
    exam.status !== "ARCHIVED" &&
    (exam.canStart ?? exam.studentStatus === "AVAILABLE")
  );
}
export function canResumeAttempt(
  attempt: Pick<ExamAttemptDetail, "status" | "canResume" | "reviewRequired">,
) {
  return (
    attempt.status === "IN_PROGRESS" &&
    attempt.canResume !== false &&
    !attempt.reviewRequired
  );
}
export function normalizeExamQuestion(item: ExamQuestion): ExamQuestion {
  return {
    ...item,
    question:
      item.question ??
      (item.type && item.content
        ? {
            id: item.questionId,
            type: item.type,
            content: item.content,
            options: item.options ?? [],
            correctOptionIds: item.correctOptionIds,
          }
        : null),
  };
}
export function restoreExamAnswers(
  server: ExamAnswer[],
  draft: ExamAnswer[],
  validIds: Set<string>,
) {
  const merged = Object.fromEntries(
    server
      .filter((answer) => validIds.has(answer.questionId))
      .map((answer) => [answer.questionId, answer]),
  );
  for (const answer of draft) {
    if (!validIds.has(answer.questionId)) continue;
    const current = merged[answer.questionId];
    if (
      !current ||
      (answer.clientSequence ?? 0) > (current.clientSequence ?? 0) ||
      (current.clientSequence == null && answer.clientSequence == null)
    )
      merged[answer.questionId] = answer;
  }
  return merged;
}
export function examResultSummary(attempt: ExamAttemptDetail) {
  const hasEssay = attempt.exam.questions.some(
    (item) => (item.question?.type ?? item.type) === "ESSAY",
  );
  const pendingGrading = hasEssay && attempt.gradingStatus !== "FINALIZED";
  return {
    pendingGrading,
    score: pendingGrading ? null : attempt.score,
    maxScore: attempt.maxScore ?? attempt.exam.totalPoints,
    autoScoredQuestions: attempt.exam.questions.filter(
      (item) =>
        (item.question?.type ?? item.type) !== "ESSAY" && !item.faultPolicy,
    ).length,
  };
}
