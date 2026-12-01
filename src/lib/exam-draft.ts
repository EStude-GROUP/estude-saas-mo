import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import type { ExamAnswer } from "@/types/learning";
import { env } from "@/config/env";

function key(userId: string, attemptId: string) {
  return `estude.exam.${encodeURIComponent(env.apiUrl)}.${encodeURIComponent(userId)}.${encodeURIComponent(attemptId)}`;
}
function draftFile(userId: string, attemptId: string) {
  const directory = new Directory(Paths.document, "exam-drafts");
  directory.create({ intermediates: true, idempotent: true });
  return new File(directory, `${key(userId, attemptId)}.json`);
}
export async function readExamDraft(
  userId: string,
  attemptId: string,
): Promise<ExamAnswer[]> {
  try {
    const text =
      Platform.OS === "web"
        ? globalThis.localStorage?.getItem(key(userId, attemptId))
        : await draftFile(userId, attemptId).text();
    const data: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(data)
      ? data.filter(
          (answer): answer is ExamAnswer =>
            typeof answer?.questionId === "string" &&
            Array.isArray(answer.selectedOptionIds) &&
            answer.selectedOptionIds.every(
              (id: unknown) => typeof id === "string",
            ) &&
            typeof answer.essayText === "string" &&
            typeof answer.flagged === "boolean" &&
            (answer.clientSequence == null ||
              (Number.isSafeInteger(answer.clientSequence) &&
                answer.clientSequence >= 0)),
        )
      : [];
  } catch {
    return [];
  }
}
export function writeExamDraft(
  userId: string,
  attemptId: string,
  answers: ExamAnswer[],
) {
  const text = JSON.stringify(answers);
  if (Platform.OS === "web")
    globalThis.localStorage?.setItem(key(userId, attemptId), text);
  else draftFile(userId, attemptId).writeSync(text);
}
export function clearExamDraft(userId: string, attemptId: string) {
  if (Platform.OS === "web")
    globalThis.localStorage?.removeItem(key(userId, attemptId));
  else {
    const file = draftFile(userId, attemptId);
    if (file.exists) file.delete();
  }
}
