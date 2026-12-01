import { useEffect, useState } from "react";
import { AppCard } from "@/components/ui/AppCard";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studentApi } from "@/features/student/api/student-api";
import {
  StudentPage,
  Chips,
  DataState,
  LabelValue,
} from "@/features/student/components/StudentUI";
import { useAsyncData } from "@/hooks/useAsyncData";
import type { GradeMark, GradeOutcome } from "@/types/gradebook";

import { formatGrade, outcomeLabel } from "@/features/student/student-view";
const levels = {
  TOT: "Tốt",
  KHA: "Khá",
  DAT: "Đạt",
  CHUA_DAT: "Chưa đạt",
  INCOMPLETE: "Chưa đủ đánh giá",
};

export function GradesScreen({ onBack }: { onBack?: () => void }) {
  const { accessToken } = useAuth();
  const state = useAsyncData(
    () => studentApi.grades(accessToken!),
    [accessToken],
  );
  const [yearId, setYearId] = useState("");
  const [classId, setClassId] = useState("");
  const [termId, setTermId] = useState("all");
  useEffect(() => {
    if (!state.data || yearId) return;
    const year =
      state.data.years.find((item) => item.status === "ACTIVE") ??
      state.data.years[0];
    setYearId(year?.id ?? "");
    setClassId(
      state.data.classes.find((item) => item.academicYearId === year?.id)?.id ??
        "",
    );
  }, [state.data, yearId]);
  const data = state.data;
  const result = data?.results.find(
    (item) => item.classId === classId && item.academicYearId === yearId,
  );
  const level =
    termId === "all"
      ? result?.annualLevel
      : result?.semesterLevels.find((item) => item.termId === termId);
  return (
    <StudentPage
      title="Sổ điểm học sinh"
      subtitle="Điểm do giáo viên ghi nhận. Ô trống là chưa đánh giá, khác với điểm 0."
      onBack={onBack}
      onRefresh={() => void state.reload()}
      refreshing={state.isLoading}
    >
      <DataState state={state} empty={!data?.years.length}>
        <Chips
          label="Năm học"
          value={yearId}
          items={
            data?.years.map((item) => ({ id: item.id, label: item.name })) ?? []
          }
          onChange={(id) => {
            setYearId(id);
            setClassId(
              data?.classes.find((item) => item.academicYearId === id)?.id ??
                "",
            );
            setTermId("all");
          }}
        />
        <Chips
          label="Lớp"
          value={classId}
          items={
            data?.classes
              .filter((item) => item.academicYearId === yearId)
              .map((item) => ({ id: item.id, label: item.name })) ?? []
          }
          onChange={setClassId}
        />
        <Chips
          label="Học kỳ"
          value={termId}
          items={[
            { id: "all", label: "Cả năm" },
            ...(data?.terms
              .filter((item) => item.academicYearId === yearId)
              .map((item) => ({ id: item.id, label: item.name })) ?? []),
          ]}
          onChange={setTermId}
        />
        <AppCard className="p-5">
          <LabelValue
            label="Kết quả học tập"
            value={level ? levels[level.level] : "Chưa có"}
          />
          {level?.adjusted ? (
            <Text variant="caption" className="text-muted">
              Kết quả đã được điều chỉnh theo quy định.
            </Text>
          ) : null}
        </AppCard>
        {result?.subjects.map((subject) => (
          <AppCard key={subject.subjectId} className="p-5">
            <Text variant="heading" className="font-bold text-ink">
              {subject.subjectName}
            </Text>
            {termId === "all" ? (
              <LabelValue
                label="Trung bình cả năm"
                value={outcomeLabel(subject.annual)}
              />
            ) : null}
            {subject.semesters
              .filter((item) => termId === "all" || item.termId === termId)
              .sort((a, b) => a.displayOrder - b.displayOrder)
              .map((term) => (
                <AppCard key={term.termId} className="mt-3 bg-slate-50 p-4">
                  <Text variant="label" className="font-bold text-brand-700">
                    {data?.terms.find((item) => item.id === term.termId)
                      ?.name ?? "Học kỳ"}
                  </Text>
                  <LabelValue
                    label="Thường xuyên"
                    value={
                      term.marks?.regular.map(formatGrade).join(" · ") || "—"
                    }
                  />
                  <LabelValue
                    label="Giữa kỳ"
                    value={formatGrade(term.marks?.midterm)}
                  />
                  <LabelValue
                    label="Cuối kỳ"
                    value={formatGrade(term.marks?.final)}
                  />
                  <LabelValue
                    label="Kết quả"
                    value={outcomeLabel(term.outcome)}
                  />
                  {term.comment ? (
                    <Text variant="label" className="font-normal mt-2 text-muted">
                      Nhận xét: {term.comment}
                    </Text>
                  ) : null}
                </AppCard>
              ))}
          </AppCard>
        ))}
        {!result?.subjects.length ? (
          <Text variant="label" className="font-normal text-muted">
            Chưa có bảng điểm cho lớp và năm học này.
          </Text>
        ) : null}
      </DataState>
    </StudentPage>
  );
}
