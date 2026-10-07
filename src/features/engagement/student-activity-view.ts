import { calendarDay, calendarZone } from "@/features/learning/calendar-view";
import type { AttendanceRecord, AttendanceStatus, PortalNotification } from "@/types/learning";

export type ActivityFilter = "all" | "unread" | "read" | AttendanceStatus;
type ActivityItem =
  | { type: "notification"; item: PortalNotification; time: number }
  | { type: "attendance"; item: AttendanceRecord; time: number };

export function studentActivityItems(
  notifications: PortalNotification[],
  attendance: AttendanceRecord[],
  { status, subject, date }: { status: ActivityFilter; subject: string; date: string },
): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const item of notifications) {
    if (status !== "all" && status !== "unread" && status !== "read") continue;
    if (status === "unread" && item.readAt) continue;
    if (status === "read" && !item.readAt) continue;
    if (subject !== "all" && item.subjectId !== subject) continue;
    if (date && calendarDay(new Date(item.createdAt), calendarZone) !== date) continue;
    items.push({ type: "notification", item, time: Date.parse(item.createdAt) || 0 });
  }
  for (const item of attendance) {
    if (status !== "all" && status !== item.status) continue;
    if (subject !== "all" && item.subject?.id !== subject) continue;
    if (date && item.sessionDate.slice(0, 10) !== date) continue;
    items.push({ type: "attendance", item, time: Date.parse(item.markedAt ?? item.sessionDate) || 0 });
  }
  return items.sort((a, b) => b.time - a.time);
}
