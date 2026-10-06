import type { GradeMark, GradeOutcome } from "@/types/gradebook";
import type { StudentExamScore } from "@/types/student-overview";
import { normalizeSearchKeyword } from "@/lib/search-keyword";
import { toVietnameseSubjectName } from "@/lib/subject-localization";
export function formatGrade(mark: GradeMark | undefined) {
  return mark == null
    ? "—"
    : mark === "PASS"
      ? "Đạt"
      : mark === "FAIL"
        ? "Chưa đạt"
        : mark.toFixed(1);
}
export function outcomeLabel(outcome?: GradeOutcome) {
  return !outcome?.complete
    ? "Chưa đủ đánh giá"
    : formatGrade(outcome.average ?? outcome.assessment);
}

export function choosePracticeOption(
  selected: string[],
  optionId: string,
  multiple: boolean,
) {
  return multiple
    ? selected.includes(optionId)
      ? selected.filter((id) => id !== optionId)
      : [...selected, optionId]
    : [optionId];
}

export function practiceRemainingSeconds(
  startedAt: string | null,
  totalQuestions: number,
  now = Date.now(),
) {
  const duration = Math.max(300, totalQuestions * 120);
  if (!startedAt) return duration;
  const start = Date.parse(startedAt);
  return Number.isFinite(start)
    ? Math.max(0, Math.ceil((start + duration * 1000 - now) / 1000))
    : 0;
}

export function studentReviewAttempts(
  items: StudentExamScore[],
  query = "",
  subjectId = "all",
  priority = "all",
) {
  const best = new Map<string, StudentExamScore>();
  for (const item of items) {
    if (item.status !== "SUBMITTED" || item.percentage == null) continue;
    const current = best.get(item.examId);
    if (!current || item.percentage > (current.percentage ?? -1))
      best.set(item.examId, item);
  }
  const keyword = normalizeSearchKeyword(query);
  return [...best.values()]
    .filter(
      (item) =>
        item.percentage! < 100 &&
        (priority !== "support" || item.percentage! < 50) &&
        (priority !== "optional" || item.percentage! >= 50) &&
        (subjectId === "all" || item.subjectId === subjectId) &&
        normalizeSearchKeyword(
          item.title,
          item.subjectName,
          toVietnameseSubjectName(item.subjectName),
          item.className,
          item.termName,
        ).includes(keyword),
    )
    .sort(
      (a, b) =>
        a.percentage! - b.percentage! ||
        (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""),
    );
}
