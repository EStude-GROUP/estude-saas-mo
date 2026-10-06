import type {
  StudentAssignmentDetail,
  SubmissionFile,
} from "@/types/assignment";
import { readLearningState, saveLearningState } from "@/lib/learning-storage";

export const assignmentStateLabels = {
  NOT_SUBMITTED: "Chưa nộp",
  MISSING: "Thiếu bài",
  EXCUSED: "Được miễn",
  WAITING_FOR_GRADING: "Chờ chấm",
  GRADED_DRAFT: "Chưa công bố",
  RETURNED: "Đã trả kết quả",
};
export function assignmentFileError(
  existing: Pick<SubmissionFile, "size">[],
  incoming: { size?: number }[],
) {
  if (!incoming.length) return null;
  if (
    existing.length + incoming.length > 5 ||
    incoming.some(
      (file) =>
        !Number.isInteger(file.size) ||
        !file.size ||
        file.size < 0 ||
        file.size > 10 * 1024 * 1024,
    ) ||
    [...existing, ...incoming].reduce(
      (total, file) => total + (file.size ?? 0),
      0,
    ) >
      25 * 1024 * 1024
  )
    return "Tối đa 5 file, từ 1 byte đến 10 MB/file và tổng 25 MB.";
  return null;
}
export function assignmentSubmissionError(
  data: StudentAssignmentDetail,
  text: string,
  files: SubmissionFile[],
) {
  if (
    !data.canSubmit ||
    data.historyOnly ||
    data.recipient.excusedAt ||
    ["NOT_OPEN", "CLOSED"].includes(data.window)
  )
    return "Bài tập hiện không nhận bài nộp.";
  if (text.length > 50000) return "Nội dung tối đa 50.000 ký tự.";
  if (!text.trim() && !files.length)
    return "Vui lòng nhập nội dung hoặc thêm file bài làm.";
  if (
    data.assignment.submissionType === "TEXT" &&
    (!text.trim() || files.length)
  )
    return "Bài tập chỉ nhận nội dung văn bản.";
  if (
    data.assignment.submissionType === "FILE" &&
    (!files.length || text.trim())
  )
    return "Bài tập chỉ nhận file bài làm.";
  if (files.some((file) => file.status !== "READY"))
    return "File chưa được xác nhận upload.";
  return null;
}
function keyFor(userId: string, assignmentId: string) {
  return `assignment-key.${encodeURIComponent(userId)}.${encodeURIComponent(assignmentId)}`;
}
// Store only the payload fingerprint and retry key; never persist submission text here.
export async function submissionKey(
  userId: string,
  assignmentId: string,
  text: string,
  fileIds: string[],
) {
  const payload = JSON.stringify({
    textContent: text.trim(),
    fileIds: [...fileIds].sort(),
  });
  const fingerprint = globalThis.crypto?.subtle
    ? Array.from(
        new Uint8Array(
          await globalThis.crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(payload),
          ),
        ),
      )
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")
    : `${Array.from(payload).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261) >>> 0}-${payload.length}`;
  const previous = await readLearningState<{
    fingerprint: string;
    key: string;
  }>(keyFor(userId, assignmentId));
  if (previous?.fingerprint === fingerprint && typeof previous.key === "string")
    return previous.key;
  const key =
    globalThis.crypto?.randomUUID?.() ??
    `submit_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  saveLearningState(keyFor(userId, assignmentId), { fingerprint, key });
  return key;
}
export function clearSubmissionKey(userId: string, assignmentId: string) {
  saveLearningState(keyFor(userId, assignmentId), null);
}

export function assignmentMimeType(file: { name: string; mimeType?: string }) {
  const byExtension: Record<string, string> = {
    pdf: "application/pdf",
    txt: "text/plain",
    csv: "text/csv",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    zip: "application/zip",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
  };
  return file.mimeType && file.mimeType !== "application/octet-stream"
    ? file.mimeType
    : (byExtension[file.name.split(".").at(-1)?.toLowerCase() ?? ""] ??
        "application/octet-stream");
}
