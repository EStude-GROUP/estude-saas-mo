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
