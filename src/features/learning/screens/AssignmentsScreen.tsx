import { useRef, useState } from "react";
import { BackHandler, View } from "react-native";
import { useEffect } from "react";
import * as DocumentPicker from "expo-document-picker";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { AppText as Text } from "@/components/ui/Typography";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import {
  assignmentApi,
  loadAssignmentDetail,
} from "@/features/learning/api/assignment-api";
import {
  assignmentStateLabels,
  assignmentFileError,
  assignmentSubmissionError,
  assignmentMimeType,
  submissionKey,
  clearSubmissionKey,
} from "@/features/learning/assignment-view";
import {
  StudentPage,
  Chips,
  DataState,
  ErrorNotice,
  LabelValue,
  dateLabel,
} from "@/features/student/components/StudentUI";
import { normalizeSearchKeyword } from "@/lib/search-keyword";
import { openDocument, uploadDocument } from "@/lib/files";
import { Alert } from "@/lib/alert";
import { useStudentAccess } from "@/features/student/components/StudentAccess";
import type { SubmissionFile } from "@/types/assignment";
import type { StudentNavigate } from "@/navigation/student-routes";

export function AssignmentsScreen({
  lessonId,
  onBack,
  onNavigate,
}: {
  lessonId?: string;
  onBack?: () => void;
  onNavigate: StudentNavigate;
}) {
  const { accessToken } = useAuth();
  const [history, setHistory] = useState("active");
  const [query, setQuery] = useState("");
  const state = useAsyncData(
    () =>
      history === "history"
        ? assignmentApi.history(accessToken!)
        : assignmentApi.list(accessToken!, lessonId),
    [accessToken, lessonId, history],
  );
  const rows =
    state.data?.assignments.filter(
      (row) =>
        (!lessonId || row.assignment.lessonId === lessonId) &&
        normalizeSearchKeyword(
          row.assignment.title,
          row.assignment.description,
        ).includes(normalizeSearchKeyword(query)),
    ) ?? [];
  return (
    <StudentPage
      title="Bài tập của tôi"
      subtitle="Bài được giao, các lần nộp và kết quả giáo viên trả."
      onBack={onBack}
      onRefresh={() => void state.reload()}
      refreshing={state.isLoading}
    >
      <Chips
        label="Phạm vi"
        value={history}
        onChange={setHistory}
        items={[
          { id: "active", label: "Đang được giao" },
          { id: "history", label: "Lịch sử" },
        ]}
      />
      <AppTextField
        label="Tìm bài tập"
        value={query}
        onChangeText={setQuery}
        icon="search"
      />
      <DataState state={state} empty={!rows.length}>
        {rows.map((row) => (
          <AppCard key={row.assignment.id} className="p-5">
            <Text variant="caption" className="font-bold text-brand-700">
              {assignmentStateLabels[row.state]}
            </Text>
            <Text variant="heading" className="mt-2 font-extrabold text-ink">
              {row.assignment.title}
            </Text>
            <LabelValue
              label="Hạn nộp"
              value={dateLabel(row.assignment.dueAt)}
            />
            <LabelValue label="Lần nộp" value={String(row.attempts.length)} />
            {row.attempts[0] ? (
              <Text variant="label" className="font-normal mt-2 text-muted">
                {row.attempts[0].isLate ? "Nộp trễ" : "Đúng hạn"} ·{" "}
                {row.attempts[0].score == null
                  ? "Chưa công bố điểm"
                  : `${row.attempts[0].score}/${row.attempts[0].maxScore} điểm`}
              </Text>
            ) : null}
            <AppButton
              className="mt-4"
              label={row.canSubmit ? "Mở bài tập & nộp bài" : "Xem bài tập"}
              onPress={() =>
                onNavigate({
                  screen: "assignment",
                  assignmentId: row.assignment.id,
                  history: history === "history",
                })
              }
            />
          </AppCard>
        ))}
      </DataState>
    </StudentPage>
  );
}

export function AssignmentDetailScreen({
  assignmentId,
  history = false,
  onBack,
}: {
  assignmentId: string;
  history?: boolean;
  onBack: () => void;
}) {
  const { user, accessToken } = useAuth();
  const access = useStudentAccess();
  const state = useAsyncData(
    () => loadAssignmentDetail(accessToken!, assignmentId, history),
    [accessToken, assignmentId, history],
  );
  const [text, setText] = useState("");
  const [files, setFiles] = useState<SubmissionFile[]>([]);
  const [message, setMessage] = useState("");
  const action = useAsyncAction();
  const pending = useRef<{ payload: string; key: string } | null>(null);
  const data = state.data;
  const canSubmit =
    data?.canSubmit && !data.historyOnly && access.can("learning.submit");
  function leave() {
    if (action.busy) return;
    if (!text.trim() && !files.length) {
      onBack();
      return;
    }
    Alert.alert(
      "Rời bài tập?",
      "Nội dung đang soạn chưa được nộp. Bạn có thể ở lại để hoàn tất.",
      [
        { text: "Ở lại", style: "cancel" },
        { text: "Rời bài tập", style: "destructive", onPress: onBack },
      ],
    );
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        leave();
        return true;
      },
    );
    return () => subscription.remove();
  }, [text, files.length, action.busy, onBack]);
  async function upload() {
    if (!canSubmit || action.busy) return;
    await action.run(async () => {
      const picked = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
        base64: false,
      });
      if (picked.canceled) return;
      const invalid = assignmentFileError(files, picked.assets);
      if (invalid) throw new Error(invalid);
      for (const asset of picked.assets) {
        const contentType = assignmentMimeType(asset);
        const session = await assignmentApi.createFileUpload(
          accessToken!,
          assignmentId,
          { fileName: asset.name, contentType, fileSize: asset.size! },
        );
        await uploadDocument(session.uploadUrl, {
          ...asset,
          mimeType: contentType,
        });
        const ready = await assignmentApi.confirmFile(
          accessToken!,
          session.file.id,
        );
        if (ready.status !== "READY")
          throw new Error("File chưa được xác nhận. Vui lòng thử lại.");
        setFiles((current) => [...current, ready]);
      }
    });
  }
  async function submit() {
    if (!data || !user || !canSubmit || action.busy) return;
    await action.run(async () => {
      const invalid = assignmentSubmissionError(data, text, files);
      if (invalid) throw new Error(invalid);
      const fileIds = files.map((file) => file.id);
      const payload = JSON.stringify({
        textContent: text.trim(),
        fileIds: [...fileIds].sort(),
      });
      const key =
        pending.current?.payload === payload
          ? pending.current.key
          : await submissionKey(user.id, assignmentId, text, fileIds);
      pending.current = { payload, key };
      const attempt = await assignmentApi.submit(accessToken!, assignmentId, {
        textContent: text.trim(),
        fileIds,
        idempotencyKey: key,
      });
      clearSubmissionKey(user.id, assignmentId);
      pending.current = null;
      setText("");
      setFiles([]);
      setMessage(
        `Đã nộp lần ${attempt.attemptNumber} · ${attempt.isLate ? "Nộp trễ" : "Đúng hạn"}.`,
      );
      await state.reload();
    });
  }
  function confirmSubmit() {
    Alert.alert(
      "Xác nhận nộp bài?",
      data?.window === "LATE"
        ? "Bài nộp này sẽ được đánh dấu trễ. Mỗi lần nộp lại tạo một lần nộp mới."
        : "Bài làm sẽ được gửi cho giáo viên. Mỗi lần nộp lại tạo một lần nộp mới.",
      [
        { text: "Kiểm tra lại", style: "cancel" },
        { text: "Nộp bài", onPress: () => void submit() },
      ],
    );
  }
  async function openFile(id: string) {
    await action.run(async () => {
      const file = await assignmentApi.fileAccess(accessToken!, id);
      await openDocument(file.url);
    });
  }
  return (
    <StudentPage
      title={data?.assignment.title ?? "Bài tập"}
      onBack={leave}
      onRefresh={action.busy ? undefined : () => void state.reload()}
      refreshing={state.isLoading}
    >
      <ErrorNotice message={action.error} />
      {message ? (
        <Text
          accessibilityRole="alert"
          variant="label" className="font-normal rounded-xl bg-emerald-50 p-4 text-emerald-700"
        >
          {message}
        </Text>
      ) : null}
      <DataState state={state}>
        {data ? (
          <>
            <AppCard className="p-5">
              <LabelValue
                label="Trạng thái"
                value={assignmentStateLabels[data.state]}
              />
              <LabelValue
                label="Điểm tối đa"
                value={String(data.assignment.maxScore)}
              />
              <LabelValue
                label="Mở nhận bài"
                value={dateLabel(data.assignment.availableFrom)}
              />
              <LabelValue
                label="Hạn nộp"
                value={dateLabel(data.assignment.dueAt)}
              />
              <LabelValue
                label="Khóa nhận bài"
                value={dateLabel(data.assignment.cutoffAt)}
              />
              <LabelValue
                label="Nộp lại"
                value={
                  data.assignment.allowResubmit
                    ? `Tối đa ${data.assignment.maxAttempts ?? "không giới hạn"} lượt`
                    : "Không"
                }
              />
              {data.window === "NOT_OPEN" && !data.historyOnly ? (
                <Text variant="label" className="font-normal mt-4 text-amber-700">
                  Bài tập chưa mở; hướng dẫn và nộp bài sẽ khả dụng từ thời điểm
                  mở nhận bài.
                </Text>
              ) : (
                <>
                  <Text variant="label" className="font-normal mt-4 text-muted">
                    {data.assignment.description}
                  </Text>
                  <Text variant="body" className="mt-3 text-ink">
                    {data.assignment.instructions}
                  </Text>
                </>
              )}
              {data.historyOnly ? (
                <Text variant="label" className="font-normal mt-4 text-amber-700">
                  Chỉ xem lịch sử; bài nộp và kết quả cũ vẫn được giữ sau khi
                  chuyển lớp hoặc lưu trữ.
                </Text>
              ) : null}
              {data.recipient.excusedAt ? (
                <Text variant="label" className="font-normal mt-4 text-emerald-700">
                  Được miễn: {data.recipient.excuseReason}. Không tính là thiếu
                  bài hoặc điểm 0.
                </Text>
              ) : null}
            </AppCard>
            {canSubmit ? (
              <AppCard className="gap-4 p-5">
                <Text variant="heading" className="font-extrabold text-ink">
                  {data.attempts.length ? "Nộp lại bài tập" : "Nộp bài"}
                </Text>
                {data.assignment.submissionType !== "FILE" ? (
                  <AppTextField
                    label="Nội dung bài làm"
                    accessibilityLabel="Nội dung bài làm"
                    multiline
                    textAlignVertical="top"
                    maxLength={50000}
                    value={text}
                    onChangeText={setText}
                    editable={!action.busy}
                    className="min-h-40"
                  />
                ) : null}
                {data.assignment.submissionType !== "TEXT" ? (
                  <>
                    <Text variant="caption" className="text-muted">
                      Tối đa 5 file, 10 MB/file, tổng 25 MB.
                    </Text>
                    <AppButton
                      label="Thêm file bài làm"
                      variant="secondary"
                      disabled={action.busy}
                      onPress={() => void upload()}
                    />
                  </>
                ) : null}
                {files.map((file) => (
                  <View
                    key={file.id}
                    className="gap-2 rounded-xl bg-slate-50 p-3"
                  >
                    <Text variant="label" className="font-normal text-ink">
                      {file.originalName} · Đã xác nhận upload
                    </Text>
                    <AppButton
                      label="Bỏ file"
                      variant="ghost"
                      disabled={action.busy}
                      onPress={() =>
                        setFiles((current) =>
                          current.filter((item) => item.id !== file.id),
                        )
                      }
                    />
                  </View>
                ))}
                {data.window === "LATE" ? (
                  <Text variant="label" className="font-normal text-amber-700">
                    Đã quá hạn đúng giờ; hệ thống còn nhận bài nộp trễ.
                  </Text>
                ) : null}
                <AppButton
                  label="Xác nhận nộp bài"
                  loading={action.busy}
                  disabled={action.busy || (!text.trim() && !files.length)}
                  onPress={confirmSubmit}
                />
                <Text variant="caption" className="text-muted">
                  Thời điểm server xác nhận nộp quyết định đúng hạn hoặc trễ.
                  Bắt đầu upload không giữ chỗ trước hạn.
                </Text>
              </AppCard>
            ) : (
              <Text variant="label" className="font-normal text-muted">
                Hiện không thể nộp mới. Chưa nộp hoặc chưa chấm không đồng nghĩa
                với điểm 0.
              </Text>
            )}
            <Text variant="heading" className="font-bold text-ink">
              Lịch sử lần nộp và kết quả
            </Text>
            {!data.attempts.length ? (
              <Text variant="label" className="font-normal text-muted">
                Chưa có lần nộp. Điểm chưa xác định.
              </Text>
            ) : (
              data.attempts.map((attempt) => (
                <AppCard key={attempt.id} className="gap-3 p-5">
                  <Text variant="label" className="font-bold text-ink">
                    Lần {attempt.attemptNumber} ·{" "}
                    {attempt.isLate ? "Nộp trễ" : "Đúng hạn"}
                  </Text>
                  <Text variant="caption" className="text-muted">
                    {dateLabel(attempt.submittedAt)} ·{" "}
                    {assignmentStateLabels[attempt.status]}
                  </Text>
                  <Text variant="label" className="font-normal text-ink">
                    {attempt.textContent}
                  </Text>
                  {attempt.files.map((file) => (
                    <AppButton
                      key={file.id}
                      label={file.originalName}
                      variant="secondary"
                      disabled={action.busy}
                      onPress={() => void openFile(file.id)}
                    />
                  ))}
                  {attempt.score == null ? (
                    <Text variant="label" className="font-normal text-muted">
                      Chưa có kết quả được công bố.
                    </Text>
                  ) : (
                    <View className="rounded-xl bg-emerald-50 p-3">
                      <Text variant="label" className="font-bold text-emerald-800">
                        Điểm đã trả: {attempt.score}/{attempt.maxScore}
                      </Text>
                      <Text variant="label" className="font-normal mt-2 text-ink">
                        {attempt.feedback}
                      </Text>
                    </View>
                  )}
                </AppCard>
              ))
            )}
          </>
        ) : null}
      </DataState>
    </StudentPage>
  );
}
