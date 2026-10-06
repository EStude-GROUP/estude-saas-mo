export type StudentRoute =
  | {
      screen: "course";
      classId: string;
      subjectId: string;
      materialId?: string;
    }
  | { screen: "exam"; examId: string }
  | { screen: "attempt"; attemptId: string }
  | { screen: "analysis"; attemptId: string }
  | {
      screen: "practice";
      practiceSetId: string;
      attemptId: string;
      planId?: string;
    }
  | { screen: "practice-result"; practiceAttemptId: string }
  | { screen: "plan"; planId: string }
  | { screen: "grades" }
  | { screen: "plans" }
  | { screen: "review" }
  | { screen: "activity" }
  | { screen: "calendar" }
  | { screen: "courses" }
  | { screen: "exams" }
  | { screen: "study-coach" }
  | { screen: "study-material"; materialId: string }
  | {
      screen:
        "knowledge-map" | "flashcards" | "study-quiz" | "mastery" | "insights";
      materialId?: string;
      attemptId?: string;
    };

export type StudentNavigate = (route: StudentRoute) => void;

/** Only known student paths from our backend may trigger in-app navigation. */
export function studentRouteFromUrl(
  value: string | null | undefined,
): StudentRoute | null {
  if (!value?.startsWith("/student/")) return null;
  try {
    const url = new URL(value, "https://estude.invalid");
    const parts = url.pathname
      .split("/")
      .filter(Boolean)
      .map(decodeURIComponent);
    if (
      parts.some((part) => part.includes("/") || part === "." || part === "..")
    )
      return null;
    const [, area, id, action] = parts;
    if (area === "courses" && id && action && parts.length === 4)
      return {
        screen: "course",
        classId: id,
        subjectId: action,
        materialId: url.searchParams.get("materialId") ?? undefined,
      };
    if (area === "exams" && id && parts.length === 3)
      return { screen: "exam", examId: id };
    if (
      area === "attempts" &&
      id &&
      (parts.length === 3 ||
        (parts.length === 4 && (action === "study" || action === "result")))
    )
      return {
        screen: action === "study" ? "analysis" : "attempt",
        attemptId: id,
      };
    if (
      area === "learning-plans" &&
      id &&
      (parts.length === 3 || (parts.length === 4 && action === "practice"))
    )
      return { screen: "plan", planId: id };
    if (area === "study-coach" && id === "practice-results" && action)
      return { screen: "practice-result", practiceAttemptId: action };
    if (area === "study-coach" && id === "practice" && action)
      return { screen: "analysis", attemptId: action };
    if (area === "study-coach" && id === "materials" && action) {
      const screen = parts[4];
      if (
        screen === "knowledge-map" ||
        screen === "flashcards" ||
        screen === "quiz" ||
        screen === "mastery" ||
        screen === "insights"
      )
        return {
          screen: screen === "quiz" ? "study-quiz" : screen,
          materialId: action,
        };
      return { screen: "study-material", materialId: action };
    }
    if (area === "review" && (id === "quiz" || id === "flashcards"))
      return {
        screen: id === "quiz" ? "study-quiz" : "flashcards",
        materialId: url.searchParams.get("documentId") ?? undefined,
      };
    if (area === "study-coach" && (id === "mastery" || id === "insights"))
      return {
        screen: id,
        materialId: url.searchParams.get("documentId") ?? undefined,
      };
    if (parts.length > 2) return null;
    if (
      area === "calendar" ||
      area === "courses" ||
      area === "exams" ||
      area === "grades" ||
      area === "activity"
    )
      return { screen: area };
    if (area === "learning-plans") return { screen: "plans" };
    if (
      area === "review" ||
      (area === "study-coach" && url.hash === "#exam-review")
    )
      return { screen: "review" };
    if (area === "study-coach") return { screen: "study-coach" };
  } catch {
    return null;
  }
  return null;
}
