import { Alert } from "@/lib/alert";
import { useEffect, useRef, useState } from "react";
import {
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Icon } from "@/components/ui/Icon";
import * as DocumentPicker from "expo-document-picker";
import { io, type Socket } from "socket.io-client";
import {
  AppText as Text,
  AppTextInput as TextInput,
} from "@/components/ui/Typography";
import { BackButton } from "@/components/ui/BackButton";
import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { Avatar } from "@/components/ui/Avatar";
import { AppButton } from "@/components/ui/AppButton";
import { ScreenState } from "@/components/ui/ScreenState";
import { ErrorNotice } from "@/features/student/components/StudentUI";
import { env } from "@/config/env";
import { useAuth } from "@/features/auth/context/AuthContext";
import { authApi } from "@/features/auth/api/auth-api";
import { learningApi } from "@/features/learning/api/learning-api";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { downloadDocument, openDocument, uploadDocument } from "@/lib/files";
import { colors } from "@/theme/colors";
import type { ChatAttachment, ChatMessage } from "@/types/learning";
import {
  chatMessageId,
  mergeChatMessages,
  validateChatFile,
} from "@/lib/chat-view";
interface ChatClass {
  id: string;
  name: string;
  code: string;
}
interface Uploaded {
  fileName: string;
  contentType: string;
  size: number;
  s3Key: string;
}
interface PendingMessage {
  classId: string;
  content: string;
  attachments: Uploaded[];
  clientMessageId: string;
}
interface Ack {
  ok: boolean;
  message?: ChatMessage | string;
  code?: string;
}

export function ChatScreen({
  initialClassId,
  onBack,
}: {
  initialClassId?: string;
  onBack?: () => void;
}) {
  const { user, accessToken } = useAuth();
  const [selectedClassId, setSelectedClassId] = useState<string | null>(
    initialClassId ?? null,
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [content, setContent] = useState("");
  const [files, setFiles] = useState<DocumentPicker.DocumentPickerAsset[]>([]);
  const [pending, setPending] = useState<PendingMessage | null>(null);
  const pendingRef = useRef<PendingMessage | null>(null);
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [hasOlder, setHasOlder] = useState(true);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const socketRef = useRef<Socket | null>(null);
  const classRef = useRef(selectedClassId);
  classRef.current = selectedClassId;
  const action = useAsyncAction();
  const classesState = useAsyncData(async (): Promise<ChatClass[]> => {
    if (!accessToken || !user) return [];
    if (user.role === "STUDENT") {
      const courses = await learningApi.getStudentCourses(accessToken);
      return Array.from(
        new Map(
          courses.map((course) => [course.schoolClass.id, course.schoolClass]),
        ).values(),
      );
    }
    if (user.role === "TEACHER")
      return learningApi.getTeacherClasses(accessToken);
    return [];
  }, [accessToken, user?.role]);
  useEffect(() => {
    if (
      classesState.data?.length &&
      !classesState.data.some((item) => item.id === selectedClassId)
    )
      setSelectedClassId(classesState.data[0].id);
  }, [classesState.data, selectedClassId]);
  const messagesState = useAsyncData(
    () =>
      accessToken && selectedClassId
        ? learningApi.getChatMessages(accessToken, selectedClassId)
        : Promise.resolve([]),
    [accessToken, selectedClassId],
  );
  useEffect(() => {
    setMessages([]);
    setHasOlder(true);
    setConnected(false);
  }, [selectedClassId]);
  useEffect(() => {
    if (messagesState.data) {
      setMessages((current) => mergeChatMessages(current, messagesState.data!));
      setHasOlder(messagesState.data.length === 40);
    }
  }, [messagesState.data]);
  useEffect(() => {
    if (!accessToken || !selectedClassId) return;
    const room = selectedClassId;
    const socket = io(`${env.socketUrl}/class-chat`, {
      transports: ["websocket"],
      auth: { token: accessToken },
    });
    socketRef.current = socket;
    const recover = () => {
      void authApi
        .getCurrentUser(accessToken)
        .catch((cause: unknown) =>
          setConnectionError(
            cause instanceof Error ? cause.message : "Phiên chat đã hết hạn.",
          ),
        );
    };
    socket.on("connect", () => {
      socket
        .timeout(10_000)
        .emit(
          "class:join",
          { classId: room },
          (error: Error | null, ack: Ack) => {
            if (classRef.current !== room) return;
            setConnected(!error && Boolean(ack?.ok));
            setConnectionError(
              error
                ? "Chưa thể kết nối phòng chat. Hãy kết nối lại."
                : ack?.ok
                  ? null
                  : typeof ack?.message === "string"
                    ? ack.message
                    : "Không thể tham gia phòng chat.",
            );
            if (!error && ack?.ok) void messagesState.refresh();
          },
        );
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", (error: Error) => {
      setConnected(false);
      setConnectionError(`Không thể kết nối chat: ${error.message}`);
      recover();
    });
    socket.on("chat:error", (error: { code?: string; message?: string }) => {
      setConnectionError(error.message ?? "Kết nối chat bị gián đoạn.");
      if (error.code === "AUTH_REQUIRED") recover();
    });
    socket.on("class:message", (message: ChatMessage) => {
      if (message.classId === classRef.current)
        setMessages((current) => mergeChatMessages(current, [message]));
    });
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        socket.connect();
        void messagesState.refresh();
      }
    });
    return () => {
      subscription.remove();
      socket.emit("class:leave", { classId: room });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken, selectedClassId, messagesState.refresh]);

  async function pick() {
    await action.run(async () => {
      const result = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      if (files.length + result.assets.length > 5)
        throw new Error("Mỗi tin nhắn tối đa 5 tệp.");
      for (const file of result.assets) {
        const error = validateChatFile(file);
        if (error) throw new Error(error);
      }
      setFiles((current) => [...current, ...result.assets]);
    });
  }
  async function sendMessage() {
    if (
      sendingRef.current ||
      !selectedClassId ||
      !accessToken ||
      !connected ||
      (!content.trim() && !files.length && !pendingRef.current)
    )
      return;
    sendingRef.current = true;
    setSending(true);
    await action.run(async () => {
      if (content.trim().length > 2000)
        throw new Error("Tin nhắn tối đa 2000 ký tự.");
      let payload = pendingRef.current;
      if (!payload) {
        const attachments: Uploaded[] = [];
        for (const file of files) {
          const info = {
            fileName: file.name,
            contentType: file.mimeType ?? "application/octet-stream",
            size: file.size!,
          };
          const signed = await learningApi.chatUploadUrl(
            accessToken,
            selectedClassId,
            info,
          );
          await uploadDocument(signed.uploadUrl, {
            ...file,
            mimeType: info.contentType,
          });
          attachments.push({ ...info, s3Key: signed.s3Key });
        }
        payload = {
          classId: selectedClassId,
          content: content.trim(),
          attachments,
          clientMessageId: chatMessageId(),
        };
        pendingRef.current = payload;
        setPending(payload);
      }
      const ack = await new Promise<Ack>((resolve, reject) => {
        const socket = socketRef.current;
        if (!socket?.connected) {
          reject(new Error("Mất kết nối. Nội dung được giữ lại để gửi tiếp."));
          return;
        }
        socket
          .timeout(15_000)
          .emit("class:message", payload, (error: Error | null, result: Ack) =>
            error
              ? reject(
                  new Error(
                    "Chưa nhận được xác nhận. Bấm gửi lại khi có mạng.",
                  ),
                )
              : resolve(result),
          );
      });
      if (!ack.ok || !ack.message || typeof ack.message === "string")
        throw new Error(
          typeof ack.message === "string"
            ? ack.message
            : "Máy chủ chưa xác nhận tin nhắn.",
        );
      setMessages((current) =>
        mergeChatMessages(current, [ack.message as ChatMessage]),
      );
      pendingRef.current = null;
      setPending(null);
      setContent("");
      setFiles([]);
    });
    sendingRef.current = false;
    setSending(false);
  }
  async function older() {
    await action.run(async () => {
      const first = messages[0];
      if (!first || !accessToken || !selectedClassId) return;
      const room = selectedClassId;
      const batch = await learningApi.getChatMessages(accessToken, room, {
        before: first.createdAt,
        beforeId: first.id,
      });
      if (classRef.current !== room) return;
      setMessages((current) => mergeChatMessages(current, batch));
      setHasOlder(batch.length === 40);
    });
  }
  async function attachment(file: ChatAttachment, preview: boolean) {
    await action.run(async () => {
      const result = await learningApi.chatAttachmentUrl(
        accessToken!,
        file.id,
        preview,
      );
      if (preview) await openDocument(result.url);
      else await downloadDocument(result.url, file.originalName, file.mimeType);
    });
  }
  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.select({ ios: "padding", android: undefined })}
      keyboardVerticalOffset={8}
    >
      <Screen className="pt-4">
        <View className="px-5">
          {onBack ? <BackButton onPress={onBack} className="mb-4" /> : null}
          <AppHeader
            eyebrow={connected ? "Đang trực tuyến" : "Trao đổi theo lớp"}
            title="Thảo luận"
          />
        </View>
        {classesState.isLoading ? (
          <ScreenState loading />
        ) : classesState.error ? (
          <ScreenState
            title="Không thể tải lớp học"
            message={classesState.error}
            onRetry={() => void classesState.reload()}
          />
        ) : !classesState.data?.length ? (
          <ScreenState
            title="Chưa có phòng thảo luận"
            message="Bạn cần thuộc một lớp học để tham gia trao đổi."
          />
        ) : (
          <>
            <ScrollView
              horizontal
              style={{ flexGrow: 0 }}
              contentContainerClassName="gap-2 px-5 py-4"
            >
              {classesState.data.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  disabled={sending || !!pending}
                  onPress={() => {
                    setContent("");
                    setFiles([]);
                    setSelectedClassId(item.id);
                  }}
                  className={`min-h-11 justify-center rounded-full px-4 ${selectedClassId === item.id ? "bg-brand-600" : "bg-white"}`}
                >
                  <Text
                    variant="label" className={`font-bold ${selectedClassId === item.id ? "text-white" : "text-muted"}`}
                  >
                    {item.code}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <View className="mx-5 mb-2">
              <Text variant="label" className="font-normal text-muted">
                {
                  classesState.data.find((item) => item.id === selectedClassId)
                    ?.name
                }{" "}
                · {connected ? "Đã kết nối" : "Chưa kết nối"}
              </Text>
              <ErrorNotice message={connectionError ?? action.error} />
              {!connected ? (
                <AppButton
                  label="Kết nối lại"
                  variant="ghost"
                  onPress={() => {
                    const socket = socketRef.current;
                    socket?.disconnect().connect();
                  }}
                />
              ) : null}
            </View>
            <ScrollView
              className="flex-1"
              contentContainerClassName="gap-4 px-5 pb-5"
            >
              {hasOlder && messages.length ? (
                <AppButton
                  label="Tải tin nhắn cũ"
                  variant="ghost"
                  loading={action.busy && !sending}
                  onPress={() => void older()}
                />
              ) : null}
              {messagesState.isLoading ? (
                <ScreenState loading />
              ) : messagesState.error ? (
                <ScreenState
                  title="Chưa tải được tin nhắn"
                  message={messagesState.error}
                  onRetry={() => void messagesState.reload()}
                />
              ) : messages.length ? (
                messages.map((message) => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    mine={message.senderId === user?.id}
                    onAttachment={(file, preview) =>
                      void attachment(file, preview)
                    }
                  />
                ))
              ) : (
                <ScreenState
                  title="Bắt đầu câu chuyện"
                  message="Gửi lời chào hoặc đặt câu hỏi cho lớp."
                />
              )}
            </ScrollView>
            <View className="gap-2 bg-canvas px-5 pb-28 pt-3">
              {files.map((file, index) => (
                <View
                  key={`${file.uri}-${index}`}
                  className="flex-row items-center justify-between"
                >
                  <Text variant="caption" className="flex-1 text-muted" numberOfLines={1}>
                    {file.name} · {Math.round(file.size! / 1024)} KB
                  </Text>
                  <Pressable
                    accessibilityLabel={`Bỏ tệp ${file.name}`}
                    disabled={sending || !!pending}
                    onPress={() =>
                      setFiles((current) =>
                        current.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Icon name="x" size={20} color={colors.muted} />
                  </Pressable>
                </View>
              ))}
              {pending ? (
                <Text variant="label" className="font-normal text-amber-700">
                  Nội dung đang chờ xác nhận. Gửi lại để kiểm tra với máy chủ.
                </Text>
              ) : null}
              <View className="flex-row items-end gap-2">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đính kèm tệp"
                  disabled={sending || action.busy || !!pending}
                  onPress={() => void pick()}
                  className="size-12 items-center justify-center rounded-full bg-white"
                >
                  <Icon
                    name="paperclip"
                    size={20}
                    color={colors.brand[600]}
                  />
                </Pressable>
                <TextInput
                  value={content}
                  onChangeText={setContent}
                  editable={!sending && !pending}
                  maxLength={2000}
                  placeholder="Viết tin nhắn..."
                  multiline
                  variant="body" className="max-h-28 min-h-12 flex-1 rounded-3xl bg-white px-4 py-3 text-ink"
                />
                <Pressable
                  accessibilityLabel={
                    pending ? "Gửi lại tin nhắn" : "Gửi tin nhắn"
                  }
                  disabled={
                    sending ||
                    action.busy ||
                    !connected ||
                    (!content.trim() && !files.length && !pending)
                  }
                  onPress={() => void sendMessage()}
                  className="size-12 items-center justify-center rounded-full bg-brand-600"
                >
                  <Icon
                    name={pending ? "refresh-cw" : "arrow-up"}
                    size={20}
                    color={colors.white}
                  />
                </Pressable>
              </View>
            </View>
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
function MessageBubble({
  message,
  mine,
  onAttachment,
}: {
  message: ChatMessage;
  mine: boolean;
  onAttachment: (file: ChatAttachment, preview: boolean) => void;
}) {
  return (
    <View className={`flex-row items-end gap-3 ${mine ? "justify-end" : ""}`}>
      {!mine ? (
        <Avatar
          name={message.sender.fullName}
          imageUrl={message.sender.avatarUrl}
          size="sm"
        />
      ) : null}
      <View className={`max-w-[84%] ${mine ? "items-end" : "items-start"}`}>
        <Text variant="caption" className="mb-1 px-1 font-semibold text-subtle">
          {mine ? "Bạn" : message.sender.fullName}
        </Text>
        <View
          className={`gap-3 rounded-3xl px-4 py-3 ${mine ? "bg-brand-600" : "bg-white"}`}
        >
          {message.content ? (
            <Text
              selectable
              variant="body" className={`${mine ? "text-white" : "text-ink"}`}
            >
              {message.content}
            </Text>
          ) : null}
          {message.attachments?.map((file) => (
            <View key={file.id} className="rounded-2xl bg-brand-50 p-3">
              <Text variant="label" className="font-bold text-brand-700">
                {file.originalName}
              </Text>
              <Text variant="caption" className="mt-1 text-muted">
                {Math.round(file.size / 1024)} KB
              </Text>
              <View className="mt-1 flex-row gap-3">
                {file.mimeType.startsWith("image/") ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onAttachment(file, true)}
                    className="min-h-11 justify-center"
                  >
                    <Text variant="label" className="font-bold text-brand-700">Xem ảnh</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onAttachment(file, false)}
                  className="min-h-11 justify-center"
                >
                  <Text variant="label" className="font-bold text-brand-700">Tải xuống</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
        <Text variant="caption" className="mt-1 px-1 text-subtle">
          {new Date(message.createdAt).toLocaleString("vi-VN", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </Text>
      </View>
    </View>
  );
}
