import type {
  AssessmentPurpose,
  GradeMark,
  GradeOutcome,
  GradeReport,
  InternalResultReport,
  LearningLevel,
} from "@/types/gradebook";

type Semester =
  GradeReport["results"][number]["subjects"][number]["semesters"][number];
export type ActivityGrade = Semester["items"][number];

export const learningLevels: Record<
  LearningLevel["level"],
  { label: string; tone: "good" | "fair" | "pass" | "fail" | "none" }
> = {
  TOT: { label: "Tốt", tone: "good" },
  KHA: { label: "Khá", tone: "fair" },
  DAT: { label: "Đạt", tone: "pass" },
  CHUA_DAT: { label: "Chưa đạt", tone: "fail" },
  INCOMPLETE: { label: "Chưa đủ đánh giá", tone: "none" },
};

export const purposeLabels: Record<AssessmentPurpose, string> = {
  REGULAR: "Đánh giá thường xuyên nội bộ",
  PRACTICE: "Luyện tập",
  MOCK_MIDTERM: "Thi thử giữa kỳ",
  MOCK_FINAL: "Thi thử cuối kỳ",
  LEGACY_REVIEW: "Dữ liệu cũ cần phân loại",
};

/** "—" means not yet evaluated, which is different from a score of 0. */
export function gradeText(mark: GradeMark | undefined) {
  return mark == null
    ? "—"
    : mark === "PASS"
      ? "Đạt"
      : mark === "FAIL"
        ? "Chưa đạt"
        : mark.toFixed(1);
}

export function outcomeText(outcome?: GradeOutcome | null) {
  return !outcome?.complete
    ? "Chưa đủ"
    : gradeText(outcome.average ?? outcome.assessment);
}

/** Colour band for a mark on the 10-point scale (or pass/fail). */
export function markTone(
  mark: GradeMark | undefined,
): "good" | "fair" | "pass" | "fail" | "none" {
  if (mark == null) return "none";
  if (mark === "PASS") return "good";
  if (mark === "FAIL") return "fail";
  if (mark >= 8) return "good";
  if (mark >= 6.5) return "fair";
  if (mark >= 5) return "pass";
  return "fail";
}
export const outcomeTone = (outcome?: GradeOutcome | null) =>
  outcome?.complete
    ? markTone(outcome.average ?? outcome.assessment)
    : ("none" as const);

/** The official column a graded activity counts towards (TX1…, GK, CK). */
export function slotLabel(slot: string | null) {
  if (!slot) return "Chưa tính vào TX/GK/CK";
  if (slot === "GK") return "Giữa kỳ";
  if (slot === "CK") return "Cuối kỳ";
  const regular = /^TX(\d+)$/.exec(slot);
  return regular ? `Thường xuyên ${regular[1]}` : slot;
}

export const sourceLabel = (source: string) =>
  source === "ASSIGNMENT"
    ? "Bài tập"
    : source === "EXAM"
      ? "Bài kiểm tra"
      : "Điểm thủ công";

export function activityGradeText(item: ActivityGrade) {
  if (item.publicationStatus !== "PUBLISHED") return "Chưa công bố";
  if (item.evaluationStatus === "MISSING") return "Chưa nộp";
  if (item.evaluationStatus === "EXCUSED") return "Được miễn";
  if (item.evaluationStatus !== "GRADED") return "Chưa chấm";
  if (item.score !== null) return `${item.score}/${item.maxScore}`;
  return item.assessment === "PASS"
    ? "Đạt"
    : item.assessment === "FAIL"
      ? "Chưa đạt"
      : "Chưa chấm";
}

export function internalResultText(item: InternalResultReport["items"][number]) {
  if (item.excused) return "Được miễn";
  if (!item.publishedAt)
    return item.evaluationStatus === "MISSING"
      ? "Chưa hoàn thành"
      : "Chưa công bố điểm";
  if (item.evaluationStatus === "MISSING") return "Chưa nộp";
  if (item.evaluationStatus !== "GRADED") return "Chưa chấm";
  if (item.score !== null) return `${item.score}/${item.maxScore}`;
  return item.assessment === "PASS"
    ? "Đạt"
    : item.assessment === "FAIL"
      ? "Chưa đạt"
      : "Chưa có điểm";
}

/** Score on the 10-point scale, only for published graded results. */
export function internalScore(item: InternalResultReport["items"][number]) {
  if (
    !item.publishedAt ||
    item.publicationStatus !== "PUBLISHED" ||
    item.excused ||
    item.evaluationStatus !== "GRADED" ||
    item.score === null ||
    item.normalizedScore === null ||
    !Number.isFinite(item.normalizedScore) ||
    item.normalizedScore < 0 ||
    item.normalizedScore > 10
  )
    return null;
  return item.normalizedScore;
}

/**
 * Default selection, as on the web: the active year (else the first), its
 * first class and its active term (else the whole year).
 */
export function defaultGradeSelection(report: GradeReport) {
  const year =
    report.years.find((item) => item.status === "ACTIVE") ?? report.years[0];
  return {
    yearId: year?.id ?? "",
    classId:
      report.classes.find((item) => item.academicYearId === year?.id)?.id ??
      "",
    termId:
      report.terms.find(
        (item) => item.academicYearId === year?.id && item.status === "ACTIVE",
      )?.id ?? "all",
  };
}
