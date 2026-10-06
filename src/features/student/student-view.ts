import type { GradeMark, GradeOutcome } from "@/types/gradebook";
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
