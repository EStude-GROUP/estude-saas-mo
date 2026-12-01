import type { PortalNotification } from "@/types/learning";
import {
  studentRouteFromUrl,
  type StudentRoute,
} from "@/navigation/student-routes";
export function notificationRoute(
  item: Pick<PortalNotification, "actionUrl" | "examId">,
): StudentRoute | null {
  return (
    studentRouteFromUrl(item.actionUrl) ??
    (item.examId ? { screen: "exam", examId: item.examId } : null)
  );
}
export function nextReviewReminder(
  items: PortalNotification[],
  dismissed: Set<string>,
) {
  return (
    items.find(
      (item) =>
        !item.readAt &&
        item.title.startsWith("Nhắc ôn tập:") &&
        !dismissed.has(item.id),
    ) ?? null
  );
}

// Other subjects with unread review reminders. The backend may send several
// reminders for one subject (one per week), so count distinct titles.
export function otherReviewReminderCount(
  items: PortalNotification[],
  shown: Pick<PortalNotification, "title">,
) {
  return new Set(
    items
      .filter(
        (item) =>
          !item.readAt &&
          item.title.startsWith("Nhắc ôn tập:") &&
          item.title !== shown.title,
      )
      .map((item) => item.title),
  ).size;
}
