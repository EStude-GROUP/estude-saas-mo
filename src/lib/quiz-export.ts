import { Platform } from "react-native";
import { File } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import type { StudyCoachQuizExport } from "@/types/study-coach";
export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
}
export function quizPrintHtml(data: StudyCoachQuizExport) {
  const body = data.questions
    .map(
      (question) =>
        `<section><strong>Câu ${question.order}.</strong> ${escapeHtml(question.content)}${question.type === "FILL_BLANK" ? '<div class="answer"></div>' : `<ol type="A">${question.options.map((option) => `<li>${escapeHtml(option.text)}</li>`).join("")}</ol>`}</section>`,
    )
    .join("");
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${escapeHtml(data.title)}</title><style>@page{size:A4;margin:18mm}body{font-family:Arial,sans-serif;color:#0f172a;font-size:13px;line-height:1.65}h1{font-size:22px}section{break-inside:avoid;margin:0 0 18px}.answer{height:28px;border-bottom:1px solid #64748b}ol{margin-top:8px}</style></head><body><h1>${escapeHtml(data.title)}</h1><p>${data.questions.length} câu hỏi · EStude</p><p>Họ và tên: _____________________　Ngày: ______________</p>${body}</body></html>`;
}
export async function exportQuizPdf(data: StudyCoachQuizExport) {
  const html = quizPrintHtml(data);
  if (Platform.OS === "web") {
    const popup = window.open("", "_blank");
    if (!popup)
      throw new Error("Cho phép mở cửa sổ in để lưu bài luyện thành PDF.");
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    popup.print();
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  try {
    if (await Sharing.isAvailableAsync())
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        UTI: ".pdf",
        dialogTitle: "Lưu câu hỏi PDF",
      });
    else await Print.printAsync({ uri });
  } finally {
    const file = new File(uri);
    if (file.exists) file.delete();
  }
}
