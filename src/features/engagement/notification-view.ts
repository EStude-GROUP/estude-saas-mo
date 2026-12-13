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

/** Server messages embed raw ISO timestamps; show them as Vietnamese local time. */
export function readableNotificationText(message: string) {
  return message.replace(
    /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})/g,
    (iso) => {
      const at = new Date(iso);
      return Number.isNaN(at.getTime())
        ? iso
        : at.toLocaleString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          });
    },
  );
}
