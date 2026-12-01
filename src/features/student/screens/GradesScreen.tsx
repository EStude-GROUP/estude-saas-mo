import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { AppCard } from "@/components/ui/AppCard";
import { Icon } from "@/components/ui/Icon";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { studentApi } from "@/features/student/api/student-api";
import {
  StudentPage,
  Chips,
  DataState,
} from "@/features/student/components/StudentUI";
import {
  activityGradeText,
  defaultGradeSelection,
  gradeText,
  internalResultText,
  internalScore,
  learningLevels,
  markTone,
  outcomeText,
  outcomeTone,
  purposeLabels,
  slotLabel,
  sourceLabel,
} from "@/features/student/grades-view";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type {
  GradeMark,
  GradeReport,
  InternalResultQuery,
} from "@/types/gradebook";

type Tone = ReturnType<typeof markTone>;
const toneClass: Record<Tone, { box: string; text: string }> = {
  good: { box: "bg-emerald-50", text: "text-emerald-700" },
  fair: { box: "bg-brand-50", text: "text-brand-700" },
  pass: { box: "bg-amber-50", text: "text-amber-700" },
  fail: { box: "bg-red-50", text: "text-red-700" },
  none: { box: "bg-slate-100", text: "text-muted" },
};
type Tab = "official" | "self-study";

export function GradesScreen({ onBack }: { onBack?: () => void }) {
  const { accessToken } = useAuth();
  const state = useAsyncData(
    () => studentApi.grades(accessToken!),
    [accessToken],
  );
  const [tab, setTab] = useState<Tab>("official");
  const [yearId, setYearId] = useState("");
  const [classId, setClassId] = useState("");
  const [termId, setTermId] = useState("all");
  useEffect(() => {
    if (!state.data || yearId) return;
    const initial = defaultGradeSelection(state.data);
    setYearId(initial.yearId);
    setClassId(initial.classId);
    setTermId(initial.termId);
  }, [state.data, yearId]);

  const data = state.data;

  return (
    <StudentPage
      title="Sổ điểm"
      hideHeader
      onBack={onBack}
      onRefresh={() => void state.reload()}
      refreshing={state.isLoading}
    >
      <Segmented<Tab>
        label="Loại báo cáo điểm"
        value={tab}
        onChange={setTab}
        items={[
          { id: "official", label: "Điểm học kỳ" },
          { id: "self-study", label: "Kết quả tự học" },
        ]}
      />
      {tab === "self-study" ? (
        <SelfStudyResults accessToken={accessToken!} />
      ) : (
        <DataState state={state} empty={!data?.years.length}>
          {data ? (
            <OfficialReport
              data={data}
              yearId={yearId}
              classId={classId}
              termId={termId}
              onYear={(id) => {
                setYearId(id);
                setClassId(
                  data.classes.find((item) => item.academicYearId === id)?.id ??
                    "",
                );
                setTermId("all");
              }}
              onClass={setClassId}
              onTerm={setTermId}
            />
          ) : null}
        </DataState>
      )}
    </StudentPage>
  );
}

function OfficialReport({
  data,
  yearId,
  classId,
  termId,
  onYear,
  onClass,
  onTerm,
}: {
  data: GradeReport;
  yearId: string;
  classId: string;
  termId: string;
  onYear: (id: string) => void;
  onClass: (id: string) => void;
  onTerm: (id: string) => void;
}) {
  const years = data.years;
  const classes = data.classes.filter((item) => item.academicYearId === yearId);
  const terms = data.terms.filter((item) => item.academicYearId === yearId);
  const result = data.results.find(
    (item) => item.classId === classId && item.academicYearId === yearId,
  );
  const level =
    termId === "all"
      ? result?.annualLevel
      : result?.semesterLevels.find((item) => item.termId === termId);
  const levelInfo = learningLevels[level?.level ?? "INCOMPLETE"];
  const termName = (id: string) =>
    data.terms.find((item) => item.id === id)?.name ?? "Học kỳ";

  return (
    <>
      <ScopePicker
        years={years.map((item) => ({ id: item.id, label: item.name }))}
        yearId={yearId}
        onYear={onYear}
        classes={classes.map((item) => ({ id: item.id, label: item.name }))}
        classId={classId}
        onClass={onClass}
      />
      <Segmented
        label="Học kỳ"
        value={termId}
        onChange={onTerm}
        items={[
          { id: "all", label: "Cả năm" },
          ...terms.map((item) => ({ id: item.id, label: item.name })),
        ]}
      />

      <AppCard className="flex-row items-center gap-4 p-5">
        <View
          className={`size-14 items-center justify-center rounded-2xl ${toneClass[levelInfo.tone].box}`}
        >
          <Icon
            name="award"
            size={28}
            color={levelInfo.tone === "none" ? colors.muted : colors.brand[700]}
          />
        </View>
        <View className="min-w-0 flex-1">
          <Text variant="label" className="font-normal text-muted">
            Kết quả học tập{" "}
            {termId === "all" ? "cả năm" : termName(termId).toLowerCase()}
          </Text>
          <Text
            variant="title"
            className={toneClass[levelInfo.tone].text}
          >
            {levelInfo.label}
          </Text>
          {level?.adjusted ? (
            <Text variant="caption" className="mt-0.5 text-muted">
              Đã điều chỉnh theo khoản 3 Điều 9
            </Text>
          ) : null}
        </View>
      </AppCard>

      {result?.subjects.length ? (
        <View className="gap-3">
          {result.subjects.map((subject) =>
            termId === "all" ? (
              <AppCard key={subject.subjectId} className="p-4">
                <Text variant="heading" className="text-ink" numberOfLines={2}>
                  {subject.subjectName}
                </Text>
                <View className="mt-3 flex-row gap-2">
                  {[1, 2].map((order) => {
                    const semester = subject.semesters.find(
                      (item) => item.displayOrder === order,
                    );
                    return (
                      <ScoreTile
                        key={order}
                        label={order === 1 ? "Học kỳ I" : "Học kỳ II"}
                        value={outcomeText(semester?.outcome)}
                        tone={outcomeTone(semester?.outcome)}
                      />
                    );
                  })}
                  <ScoreTile
                    label="Cả năm"
                    value={outcomeText(subject.annual)}
                    tone={outcomeTone(subject.annual)}
                    strong
                  />
                </View>
              </AppCard>
            ) : (
              <TermSubjectCard
                key={subject.subjectId}
                name={subject.subjectName}
                semester={subject.semesters.find(
                  (item) => item.termId === termId,
                )}
              />
            ),
          )}
        </View>
      ) : (
        <EmptyCard
          icon="book-open"
          title="Chưa có bảng điểm"
          message="Chưa có môn học hoặc sổ điểm trong lớp và năm học đã chọn."
        />
      )}

      <View className="rounded-2xl bg-slate-100 p-4">
        <Text variant="caption" className="text-muted">
          Chỉ hiển thị điểm giáo viên đã công bố. Dấu — là chưa đánh giá, khác
          với điểm 0. ĐTB học kỳ = (tổng TX + 2 × GK + 3 × CK) / (số cột TX +
          5). ĐTB cả năm = (HKI + 2 × HKII) / 3; môn nhận xét dùng kết quả HKII.
          Kết quả học tập không phải quyết định lên lớp hay khen thưởng.
        </Text>
      </View>
    </>
  );
}

function TermSubjectCard({
  name,
  semester,
}: {
  name: string;
  semester?: GradeReport["results"][number]["subjects"][number]["semesters"][number];
}) {
  const [open, setOpen] = useState(false);
  const items = semester?.items ?? [];
  const configured = Boolean(semester?.policy);
  const tone = configured ? outcomeTone(semester?.outcome) : "none";
  return (
    <AppCard className="p-4">
      <View className="flex-row items-start gap-3">
        <Text
          variant="heading"
          className="min-w-0 flex-1 text-ink"
          numberOfLines={2}
        >
          {name}
        </Text>
        <View
          className={`min-w-16 items-center rounded-xl px-3 py-1.5 ${toneClass[tone].box}`}
        >
          <Text variant="caption" className="text-muted">
            ĐTB
          </Text>
          <Text variant="heading" className={toneClass[tone].text}>
            {configured ? outcomeText(semester?.outcome) : "—"}
          </Text>
        </View>
      </View>
      {!configured ? (
        <Text variant="label" className="mt-2 font-normal text-amber-700">
          Môn học chưa được cấu hình sổ điểm cho học kỳ này.
        </Text>
      ) : null}

      <Text variant="label" className="mt-3 font-bold text-subtle">
        Thường xuyên
      </Text>
      <View className="mt-1.5 flex-row flex-wrap gap-2">
        {semester?.marks?.regular.length ? (
          semester.marks.regular.map((mark, index) => (
            <MarkPill key={index} mark={mark} />
          ))
        ) : (
          <MarkPill mark={null} />
        )}
      </View>
      <View className="mt-3 flex-row gap-2">
        <ScoreTile
          label="Giữa kỳ"
          value={gradeText(semester?.marks?.midterm)}
          tone={markTone(semester?.marks?.midterm)}
        />
        <ScoreTile
          label="Cuối kỳ"
          value={gradeText(semester?.marks?.final)}
          tone={markTone(semester?.marks?.final)}
        />
      </View>
      {semester?.comment ? (
        <View className="mt-3 rounded-xl bg-slate-50 p-3">
          <Text variant="caption" className="font-bold text-subtle">
            Nhận xét của giáo viên
          </Text>
          <Text variant="label" className="mt-1 font-normal text-ink">
            {semester.comment}
          </Text>
        </View>
      ) : null}

      {items.length ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((value) => !value)}
            className="mt-3 min-h-11 flex-row items-center justify-between border-t border-line pt-3"
          >
            <Text variant="label" className="font-bold text-brand-700">
              Điểm theo hoạt động ({items.length})
            </Text>
            <Icon
              name={open ? "chevron-up" : "chevron-down"}
              size={20}
              color={colors.brand[700]}
            />
          </Pressable>
          {open
            ? items.map((item) => (
                <View
                  key={item.id}
                  className="mt-2 flex-row items-center gap-3 rounded-xl bg-slate-50 p-3"
                >
                  <View className="min-w-0 flex-1">
                    <Text
                      variant="label"
                      className="font-semibold text-ink"
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>
                    <Text variant="caption" className="mt-0.5 text-muted">
                      {sourceLabel(item.sourceType)} ·{" "}
                      {slotLabel(item.officialSlot)}
                    </Text>
                  </View>
                  <Text variant="label" className="font-bold text-ink">
                    {activityGradeText(item)}
                  </Text>
                </View>
              ))
            : null}
        </>
      ) : null}
    </AppCard>
  );
}

function SelfStudyResults({ accessToken }: { accessToken: string }) {
  const [query, setQuery] = useState<InternalResultQuery>({});
  const state = useAsyncData(
    () => studentApi.internalResults(accessToken, query),
    [accessToken, JSON.stringify(query)],
  );
  const data = state.data;
  useEffect(() => {
    if (!data || query.academicYearId || !data.years.length) return;
    const rows = data.rows;
    const published = (yearOrTerm: (row: (typeof rows)[number]) => boolean) =>
      rows.some(
        (row) => yearOrTerm(row) && row.groups.some((group) => group.publishedCount),
      );
    const year =
      data.years.find((item) => item.status === "ACTIVE") ??
      data.years.find((item) => published((row) => row.academicYearId === item.id)) ??
      data.years[0];
    const yearTerms = data.terms.filter((item) => item.academicYearId === year.id);
    const term =
      yearTerms.find((item) => item.status === "ACTIVE") ??
      [...yearTerms]
        .sort((a, b) => b.displayOrder - a.displayOrder)
        .find((item) => published((row) => row.termId === item.id)) ??
      yearTerms[0];
    setQuery({
      academicYearId: year.id,
      classId: data.classes.find((item) => item.academicYearId === year.id)?.id,
      termId: term?.id,
      page: 1,
    });
  }, [data, query.academicYearId]);

  const terms =
    data?.terms.filter((item) => item.academicYearId === query.academicYearId) ??
    [];
  const pagination = data?.pagination;
  const offset = pagination ? (pagination.page - 1) * pagination.pageSize : 0;

  return (
    <>
      <View className="rounded-2xl bg-brand-50 p-4">
        <Text variant="label" className="font-normal text-brand-700">
          Trung bình chỉ tính bài đánh giá thường xuyên đã công bố. Luyện tập
          và thi thử được theo dõi riêng, không tính vào sổ điểm học kỳ.
        </Text>
      </View>
      <DataState state={state}>
        {data ? (
          <>
            {data.years.length > 1 ? (
              <Chips
                label="Năm học"
                value={query.academicYearId ?? ""}
                items={data.years.map((item) => ({
                  id: item.id,
                  label: item.name,
                }))}
                onChange={(id) =>
                  setQuery({
                    academicYearId: id,
                    classId: data.classes.find(
                      (item) => item.academicYearId === id,
                    )?.id,
                    termId: data.terms.find(
                      (item) =>
                        item.academicYearId === id && item.status === "ACTIVE",
                    )?.id,
                    page: 1,
                  })
                }
              />
            ) : null}
            {terms.length ? (
              <Segmented
                label="Học kỳ"
                value={query.termId ?? ""}
                onChange={(id) =>
                  setQuery({
                    ...query,
                    termId: id || undefined,
                    subjectId: undefined,
                    page: 1,
                  })
                }
                items={[
                  { id: "", label: "Cả năm" },
                  ...terms.map((item) => ({ id: item.id, label: item.name })),
                ]}
              />
            ) : null}
            {data.subjects.length > 1 ? (
              <Chips
                label="Môn học"
                value={query.subjectId ?? ""}
                items={[
                  { id: "", label: "Tất cả môn" },
                  ...data.subjects.map((item) => ({
                    id: item.id,
                    label: item.name,
                  })),
                ]}
                onChange={(id) =>
                  setQuery({ ...query, subjectId: id || undefined, page: 1 })
                }
              />
            ) : null}

            {data.rows.length ? (
              <View className="gap-3">
                {data.rows.map((row) => {
                  const regular = row.groups.find(
                    (group) => group.purpose === "REGULAR",
                  );
                  const others = row.groups.filter(
                    (group) =>
                      group.purpose !== "REGULAR" && group.publishedCount > 0,
                  );
                  const percent = row.completionPercentage ?? 0;
                  const tone = markTone(regular?.average ?? null);
                  return (
                    <AppCard
                      key={`${row.classId}:${row.termId}:${row.subjectId}`}
                      className="p-4"
                    >
                      <View className="flex-row items-start gap-3">
                        <View className="min-w-0 flex-1">
                          <Text
                            variant="heading"
                            className="text-ink"
                            numberOfLines={2}
                          >
                            {row.subjectName}
                          </Text>
                          <Text variant="caption" className="mt-0.5 text-muted">
                            {data.terms.find((item) => item.id === row.termId)
                              ?.name ?? ""}{" "}
                            ·{" "}
                            {data.classes.find((item) => item.id === row.classId)
                              ?.code ?? ""}
                          </Text>
                        </View>
                        <View
                          className={`min-w-16 items-center rounded-xl px-3 py-1.5 ${toneClass[tone].box}`}
                        >
                          <Text variant="caption" className="text-muted">
                            TB tự học
                          </Text>
                          <Text
                            variant="heading"
                            className={toneClass[tone].text}
                          >
                            {regular?.average == null
                              ? "—"
                              : regular.average.toFixed(1)}
                          </Text>
                        </View>
                      </View>
                      <Text variant="caption" className="mt-1 text-muted">
                        {regular?.scoredCount ?? 0} bài có điểm ·{" "}
                        {regular?.publishedCount ?? 0} kết quả công bố
                      </Text>
                      <View className="mt-3 flex-row items-baseline justify-between">
                        <Text variant="label" className="font-bold text-ink">
                          Hoàn thành {row.completedCount}/{row.assignedCount} bài
                        </Text>
                        {row.completionPercentage !== null ? (
                          <Text
                            variant="label"
                            className="font-bold text-brand-700"
                          >
                            {row.completionPercentage}%
                          </Text>
                        ) : null}
                      </View>
                      <View className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                        <View
                          className={`h-full rounded-full ${percent >= 100 ? "bg-emerald-500" : "bg-brand-500"}`}
                          style={{ width: `${Math.min(100, percent)}%` }}
                        />
                      </View>
                      {row.excusedCount ? (
                        <Text variant="caption" className="mt-1 text-muted">
                          Được miễn {row.excusedCount} bài
                        </Text>
                      ) : null}
                      {others.length ||
                      (regular && regular.passCount + regular.failCount > 0) ? (
                        <View className="mt-3 gap-1 rounded-xl bg-slate-50 p-3">
                          {others.map((group) => (
                            <Text
                              key={group.purpose}
                              variant="caption"
                              className="text-muted"
                            >
                              {purposeLabels[group.purpose]}:{" "}
                              {group.average === null
                                ? `${group.passCount} Đạt / ${group.failCount} Chưa đạt`
                                : `${group.average.toFixed(1)}/10`}
                            </Text>
                          ))}
                          {regular &&
                          regular.passCount + regular.failCount > 0 ? (
                            <Text variant="caption" className="text-muted">
                              Đánh giá đạt/chưa đạt: {regular.passCount} Đạt /{" "}
                              {regular.failCount} Chưa đạt
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                    </AppCard>
                  );
                })}
              </View>
            ) : (
              <EmptyCard
                icon="layers"
                title="Chưa có kết quả"
                message="Chưa có kết quả tự học trong phạm vi đã chọn."
              />
            )}

            {data.items.length ? (
              <View>
                <Text variant="heading" className="text-xl font-extrabold text-ink">
                  Từng hoạt động
                </Text>
                <Text variant="caption" className="mt-1 text-muted">
                  Điểm quy đổi về thang 10. Dấu — là chưa có điểm số, không
                  phải điểm 0.
                </Text>
                <View className="mt-3 gap-2">
                  {data.items.map((item, index) => {
                    const score = internalScore(item);
                    const tone = markTone(score);
                    return (
                      <AppCard key={item.id} className="p-3.5">
                        <View className="flex-row items-center gap-3">
                          <View className="size-9 items-center justify-center rounded-xl bg-slate-100">
                            <Text variant="caption" className="font-bold text-muted">
                              {offset + index + 1}
                            </Text>
                          </View>
                          <View className="min-w-0 flex-1">
                            <Text
                              variant="label"
                              className="font-semibold text-ink"
                              numberOfLines={2}
                            >
                              {item.title}
                            </Text>
                            <Text variant="caption" className="mt-0.5 text-muted">
                              {purposeLabels[item.assessmentPurpose]}
                            </Text>
                          </View>
                          <Text
                            variant="label"
                            className={`font-bold ${score === null ? "text-muted" : toneClass[tone].text}`}
                          >
                            {internalResultText(item)}
                          </Text>
                        </View>
                        {score !== null ? (
                          <View className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <View
                              className={`h-full rounded-full ${tone === "good" ? "bg-emerald-500" : tone === "fair" ? "bg-brand-500" : tone === "pass" ? "bg-amber-500" : "bg-red-500"}`}
                              style={{ width: `${score * 10}%` }}
                            />
                          </View>
                        ) : null}
                        {item.feedback ? (
                          <Text variant="caption" className="mt-2 text-muted">
                            Nhận xét: {item.feedback}
                          </Text>
                        ) : null}
                      </AppCard>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {pagination && pagination.total > pagination.pageSize ? (
              <View className="flex-row items-center gap-3">
                <PageButton
                  label="Trang trước"
                  disabled={pagination.page <= 1}
                  onPress={() =>
                    setQuery({ ...query, page: pagination.page - 1 })
                  }
                />
                <Text variant="label" className="font-bold text-muted">
                  {pagination.page}/
                  {Math.ceil(pagination.total / pagination.pageSize)}
                </Text>
                <PageButton
                  label="Trang sau"
                  disabled={
                    pagination.page * pagination.pageSize >= pagination.total
                  }
                  onPress={() =>
                    setQuery({ ...query, page: pagination.page + 1 })
                  }
                />
              </View>
            ) : null}
            {data.unclassifiedCount > 0 ? (
              <Text variant="caption" className="text-amber-700">
                Có {data.unclassifiedCount} hoạt động cũ cần phân loại; các
                điểm này không được cộng vào trung bình.
              </Text>
            ) : null}
          </>
        ) : null}
      </DataState>
    </>
  );
}

/** Year and class: a chip row only when there is something to choose. */
function ScopePicker({
  years,
  yearId,
  onYear,
  classes,
  classId,
  onClass,
}: {
  years: Array<{ id: string; label: string }>;
  yearId: string;
  onYear: (id: string) => void;
  classes: Array<{ id: string; label: string }>;
  classId: string;
  onClass: (id: string) => void;
}) {
  const year = years.find((item) => item.id === yearId);
  const schoolClass = classes.find((item) => item.id === classId);
  return (
    <>
      {years.length > 1 ? (
        <Chips label="Năm học" value={yearId} items={years} onChange={onYear} />
      ) : null}
      {classes.length > 1 ? (
        <Chips label="Lớp" value={classId} items={classes} onChange={onClass} />
      ) : null}
      {years.length <= 1 && classes.length <= 1 ? (
        <View className="flex-row flex-wrap gap-2">
          {year ? <InfoPill icon="calendar" label={`Năm học ${year.label}`} /> : null}
          {schoolClass ? (
            <InfoPill icon="users" label={`Lớp ${schoolClass.label}`} />
          ) : null}
        </View>
      ) : null}
    </>
  );
}

function InfoPill({
  icon,
  label,
}: {
  icon: "calendar" | "users";
  label: string;
}) {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2">
      <Icon name={icon} size={16} color={colors.muted} />
      <Text variant="label" className="font-semibold text-ink">
        {label}
      </Text>
    </View>
  );
}

/**
 * Two-to-four option switch. The active option only changes background —
 * toggling shadow classes at runtime hangs NativeWind on Android.
 */
function Segmented<T extends string>({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: T;
  onChange: (id: T) => void;
  items: Array<{ id: T; label: string }>;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row rounded-2xl bg-slate-100 p-1"
    >
      {items.map((item) => {
        const on = item.id === value;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="radio"
            accessibilityLabel={item.label}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(item.id)}
            className={`min-h-11 flex-1 items-center justify-center rounded-xl px-2 ${on ? "bg-white" : ""}`}
          >
            <Text
              variant="label"
              numberOfLines={1}
              className={`font-bold ${on ? "text-brand-700" : "text-muted"}`}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ScoreTile({
  label,
  value,
  tone,
  strong = false,
}: {
  label: string;
  value: string;
  tone: Tone;
  strong?: boolean;
}) {
  return (
    <View
      className={`min-w-0 flex-1 items-center rounded-xl px-2 py-2.5 ${toneClass[tone].box} ${strong ? "border border-line" : ""}`}
    >
      <Text variant="caption" className="text-muted" numberOfLines={1}>
        {label}
      </Text>
      <Text
        variant={strong ? "title" : "heading"}
        className={toneClass[tone].text}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

function MarkPill({ mark }: { mark: GradeMark }) {
  const tone = markTone(mark);
  return (
    <View
      className={`min-w-12 items-center rounded-lg px-2.5 py-1.5 ${toneClass[tone].box}`}
    >
      <Text variant="label" className={`font-bold ${toneClass[tone].text}`}>
        {gradeText(mark)}
      </Text>
    </View>
  );
}

function PageButton({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-11 flex-1 items-center justify-center rounded-2xl ${disabled ? "bg-slate-100" : "bg-brand-50"}`}
    >
      <Text
        variant="label"
        className={`font-bold ${disabled ? "text-subtle" : "text-brand-700"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function EmptyCard({
  icon,
  title,
  message,
}: {
  icon: "book-open" | "layers";
  title: string;
  message: string;
}) {
  return (
    <AppCard className="items-center px-6 py-8">
      <View className="size-14 items-center justify-center rounded-2xl bg-brand-50">
        <Icon name={icon} size={26} color={colors.brand[600]} />
      </View>
      <Text variant="heading" className="mt-3 text-center text-ink">
        {title}
      </Text>
      <Text variant="label" className="mt-1 text-center font-normal text-muted">
        {message}
      </Text>
    </AppCard>
  );
}
