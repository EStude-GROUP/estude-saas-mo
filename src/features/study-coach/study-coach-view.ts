import { ApiError } from "@/lib/api-client";
import type { ConceptMasteryState, InsightActionType, StudyCoachMaterialLifecycle } from "@/types/study-coach";

export const materialLifecycleLabels: Record<StudyCoachMaterialLifecycle, string> = {
  UPLOAD_PENDING: "Đang chờ tải lên",
  READY_TO_PROCESS: "Đã tải lên · Chờ xử lý",
  PROCESSING: "AI đang phân tích tài liệu...",
  CANCELLED: "Đã hủy xử lý",
  READY: "Sẵn sàng học",
  FAILED: "Không thể xử lý tài liệu",
  UNAVAILABLE: "Tài liệu tạm thời không khả dụng",
};

export const masteryLabels: Record<ConceptMasteryState, string> = {
  NEW: "Mới",
  NEEDS_SUPPORT: "Cần hỗ trợ",
  DEVELOPING: "Đang phát triển",
  PROFICIENT: "Thành thạo",
  STRONG: "Vững chắc",
};
export const difficultyLabels = { EASY: "Dễ", MEDIUM: "Trung bình", HARD: "Thử thách" } as const;
export const actionLabels: Record<InsightActionType, string> = {
  LEARN: "Học khái niệm",
  PRACTICE: "Luyện quiz",
  REVIEW: "Ôn flashcard",
  CHALLENGE: "Thử thách",
};

export function safeStudyCoachError(cause: unknown, fallback: string) {
  if (!(cause instanceof ApiError)) return cause instanceof Error ? cause.message : fallback;
  if (cause.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  if (cause.status === 0) return "Bạn đang ngoại tuyến. Hãy kiểm tra mạng rồi thử lại.";
  if (cause.status === 403) return "Bạn không có quyền truy cập nội dung này.";
  if (cause.status === 404) return "Nội dung không còn tồn tại hoặc không thuộc tài khoản của bạn.";
  if (cause.status === 409) return "Dữ liệu đã thay đổi. Hãy tải lại trạng thái mới nhất.";
  if (cause.status === 413) return "Phạm vi học tập quá lớn để phân tích trong một lần.";
  if (cause.status === 429) return "Bạn thao tác quá nhanh. Vui lòng thử lại sau.";
  if (cause.status >= 500) return "Study Coach tạm thời chưa phản hồi. Vui lòng thử lại sau.";
  return cause.message || fallback;
}

export function safeMaterialError(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.status === 404) return "Không tìm thấy tài liệu.";
    if (cause.status === 409) return "Tài liệu đang được xử lý.";
    if (cause.status === 413) return "Tài liệu vượt quá giới hạn cho phép.";
  }
  return safeStudyCoachError(cause, "Không thể tải tài liệu lúc này.");
}

export function safeKnowledgeMapError(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.status === 404) return "Không tìm thấy tài liệu.";
    if (cause.status === 409) return "Knowledge Map đang được chuẩn bị.";
    if (cause.status === 503) return "Không thể tải Knowledge Map lúc này. Vui lòng thử lại sau.";
  }
  return safeStudyCoachError(cause, "Không thể tải Knowledge Map lúc này.");
}

export function isInsightDisabled(cause: unknown) {
  return cause instanceof ApiError && cause.status === 503 && /not enabled|chưa.*bật/i.test(cause.message);
}
