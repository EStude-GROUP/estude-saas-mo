import { Screen } from "@/components/layout/Screen";
import { useAuth } from "@/features/auth/context/AuthContext";
import { WeeklyCalendar } from "@/features/learning/components/WeeklyCalendar";

export function CalendarScreen({ onOpenExam, onOpenAssignment }: {
  onOpenExam: (id: string) => void;
  onOpenAssignment: (id: string) => void;
}) {
  const { user, accessToken } = useAuth();
  if (!accessToken || user?.role !== "STUDENT") return null;
  return (
    <Screen scrollable className="pb-32 pt-4" scrollViewProps={{ nestedScrollEnabled: true }}>
      <WeeklyCalendar accessToken={accessToken} onOpenEvent={(event) =>
        event.type === "EXAM" ? onOpenExam(event.sourceId) : onOpenAssignment(event.sourceId)
      } />
    </Screen>
  );
}
