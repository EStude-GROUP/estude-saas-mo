import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import * as DocumentPicker from "expo-document-picker";

import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { AppText as Text } from "@/components/ui/Typography";
import { studyCoachApi } from "@/features/study-coach/api/study-coach-api";
import { safeStudyCoachError } from "@/features/study-coach/study-coach-view";
import { colors } from "@/theme/colors";
import type { StudyCoachSubject } from "@/types/study-coach";

const MAX_PDF_SIZE = 50 * 1024 * 1024;

interface Props {
  accessToken: string;
  onUploaded: () => Promise<void>;
}

export function StudyCoachMaterialUpload({ accessToken, onUploaded }: Props) {
  const [subjects, setSubjects] = useState<StudyCoachSubject[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoadingSubjects(true);
    void studyCoachApi.getSubjects(accessToken)
      .then((items) => {
        if (!active) return;
        const available = items.filter((item) => item.isActive !== false);
        setSubjects(available);
        if (available.length === 1) setSubjectId(available[0].id);
      })
      .catch((cause) => {
        if (active) setError(safeStudyCoachError(cause, "Không thể tải danh sách môn học."));
      })
      .finally(() => {
        if (active) setLoadingSubjects(false);
      });
    return () => { active = false; };
  }, [accessToken]);

  async function selectAndUpload() {
    if (!subjectId || uploading) return;
    setError("");
    setMessage("");
    const result = await DocumentPicker.getDocumentAsync({
      type: "application/pdf",
      copyToCacheDirectory: true,
      multiple: false,
      base64: false,
    });
    if (result.canceled) return;

    const document = result.assets[0];
    if (!document.name.toLowerCase().endsWith(".pdf") || (document.mimeType && document.mimeType !== "application/pdf")) {
      setError("Study Coach hiện chỉ hỗ trợ tệp PDF.");
      return;
    }
    if (!document.size || document.size > MAX_PDF_SIZE) {
      setError("Tệp PDF phải có kích thước từ 1 byte đến 50 MB.");
      return;
    }

    setUploading(true);
    try {
      const session = await studyCoachApi.createMaterialUpload(accessToken, {
        fileName: document.name,
        contentType: "application/pdf",
        fileSize: document.size,
        subjectId,
      });
      await studyCoachApi.uploadMaterialToAuthorizedUrl(session, document);
      await studyCoachApi.confirmMaterialUpload(accessToken, session.material.id);
      await studyCoachApi.processMaterial(accessToken, session.material.id);
      setMessage("Đã tải tài liệu. AI đang xử lý trong nền.");
      await onUploaded();
    } catch (cause) {
      setError(safeStudyCoachError(cause, "Không thể hoàn tất tải tài liệu."));
    } finally {
      setUploading(false);
    }
  }

  return (
    <AppCard className="mt-3 p-5">
      <View className="flex-row items-center gap-4">
        <View className="size-12 items-center justify-center rounded-2xl bg-brand-500">
          <Icon name="upload-cloud" size={24} color="#ffffff" />
        </View>
        <View className="min-w-0 flex-1">
          <Text variant="heading" className="text-ink">Tải PDF để tạo bộ học</Text>
          <Text variant="label" className="font-normal mt-0.5 text-muted">AI tạo Knowledge Map, Flashcards và Quiz.</Text>
        </View>
      </View>

      <Text variant="label" className="mt-5 font-bold text-ink">Chọn môn học</Text>
      {loadingSubjects ? (
        <Text variant="label" className="font-normal mt-2 text-muted">Đang tải môn học...</Text>
      ) : subjects.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mx-5 mt-2"
          contentContainerClassName="gap-2 px-5"
        >
          {subjects.map((subject) => (
            <Pressable
              key={subject.id}
              accessibilityRole="radio"
              accessibilityLabel={subject.vietnameseName || subject.name}
              accessibilityState={{ checked: subjectId === subject.id }}
              onPress={() => setSubjectId(subject.id)}
              className={`min-h-11 max-w-60 flex-row items-center gap-1.5 rounded-full border px-4 ${subjectId === subject.id ? "border-brand-600 bg-brand-600" : "border-line bg-white"}`}
            >
              {subjectId === subject.id ? <Icon name="check" size={16} color="#ffffff" /> : null}
              <Text numberOfLines={1} variant="label" className={`font-bold ${subjectId === subject.id ? "text-white" : "text-ink"}`}>
                {subject.vietnameseName || subject.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Text variant="label" className="font-normal mt-2 text-orange-700">Chưa có môn học hoạt động để gắn tài liệu.</Text>
      )}

      {error ? <Text accessibilityRole="alert" variant="label" className="mt-4 rounded-2xl bg-red-50 p-3 font-semibold text-red-700">{error}</Text> : null}
      {message ? <Text accessibilityRole="alert" variant="label" className="mt-4 rounded-2xl bg-emerald-50 p-3 font-semibold text-emerald-700">{message}</Text> : null}
      <AppButton
        className="mt-5"
        label={uploading ? "Đang tải lên..." : "Chọn PDF và tải lên"}
        loading={uploading}
        disabled={!subjectId || loadingSubjects}
        onPress={() => void selectAndUpload()}
      />
    </AppCard>
  );
}
