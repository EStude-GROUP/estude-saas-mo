import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import type { StudyCoachGenerationJob } from "@/types/study-coach";

export function PracticeGeneration({ materialId, enabled }: { materialId: string; enabled: boolean }) {
  const { accessToken } = useAuth();
  const [job, setJob] = useState<StudyCoachGenerationJob | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const active = job?.status === "PENDING" || job?.status === "PROCESSING";
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const next = await studyCoachApi.getPracticeGeneration(accessToken!, materialId);
        if (cancelled) return;
        setJob(next); setError("");
        if (next?.status === "PENDING" || next?.status === "PROCESSING") timer = setTimeout(() => void read(), 4000);
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Chưa tải được trạng thái tạo nội dung.");
          timer = setTimeout(() => void read(), 8000);
        }
      }
    }
    void read();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [accessToken, materialId, job?.jobId]);
  async function generate(kind: "FLASHCARDS" | "QUESTIONS") {
    if (!accessToken || locked.current || active) return;
    locked.current = true; setStarting(true); setError("");
    try { setJob(await studyCoachApi.generatePractice(accessToken, materialId, kind)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể tạo thêm nội dung."); }
    finally { locked.current = false; setStarting(false); }
  }
  return <AppCard className="gap-3 p-5">
    <Text variant="heading" className="font-bold text-ink">Học thêm từ tài liệu</Text>
    <Text variant="body" className="text-muted">Tạo thêm các góc hỏi mới, giữ nguyên thẻ cũ và tiến độ. Số lượng tùy tài liệu và hạn mức AI của trường.</Text>
    <AppButton label="Tạo thêm flashcard" variant="secondary" disabled={!enabled || starting || active} onPress={() => void generate("FLASHCARDS")} />
    <AppButton label="Tạo thêm câu hỏi" variant="secondary" disabled={!enabled || starting || active} onPress={() => void generate("QUESTIONS")} />
    <View accessibilityLiveRegion="polite">
      {starting || active ? <Text variant="body" className="text-brand-700">AI đang chờ hoặc đang tạo nội dung. Bạn vẫn có thể học bộ hiện có.</Text> : null}
      {!starting && job?.status === "COMPLETED" ? <Text variant="body" className="text-emerald-700">Đã bổ sung nội dung. Mở flashcard hoặc bài luyện để bắt đầu lượt mới.</Text> : null}
      {!starting && job?.status === "FAILED" ? <Text variant="body" className="text-amber-700">{job.errorCode === "AI_QUOTA_EXCEEDED" ? "Hạn mức AI của trường chưa đủ. Vui lòng liên hệ nhà trường; bộ hiện có vẫn học được." : job.errorCode === "STUDY_NO_NEW_CONTENT" ? "Chưa tìm được nội dung mới đủ khác biệt. Hãy tiếp tục ôn bộ hiện có." : "Chưa tạo được nội dung mới. Bạn có thể thử lại; bộ cũ vẫn được giữ nguyên."}</Text> : null}
      {error ? <Text variant="body" className="text-rose-700">{error}</Text> : null}
    </View>
  </AppCard>;
}
