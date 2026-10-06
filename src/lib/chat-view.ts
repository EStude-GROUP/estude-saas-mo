import type { ChatMessage } from "@/types/learning";
export function chatMessageId() {
  return Array.from({ length: 24 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join("");
}
export function mergeChatMessages(
  current: ChatMessage[],
  incoming: ChatMessage[],
) {
  return Array.from(
    new Map(
      [...current, ...incoming].map((message) => [message.id, message]),
    ).values(),
  ).sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}
export function validateChatFile(file: {
  name: string;
  size?: number;
  mimeType?: string;
}) {
  if (!file.size || file.size > 10 * 1024 * 1024)
    return "Tệp phải có dung lượng từ 1 byte đến 10 MB.";
  if (!file.name.trim() || file.name.length > 180)
    return "Tên tệp cần từ 1–180 ký tự.";
  if (
    ["application/x-msdownload", "application/x-sh"].includes(
      file.mimeType ?? "",
    )
  )
    return "Loại tệp này không được hỗ trợ.";
  return null;
}
