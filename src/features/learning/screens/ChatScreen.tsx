import { useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppText as Text, AppTextInput as TextInput } from "@/components/ui/Typography";
import { io, type Socket } from "socket.io-client";

import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { Avatar } from "@/components/ui/Avatar";
import { ScreenState } from "@/components/ui/ScreenState";
import { env } from "@/config/env";
import { useAuth } from "@/features/auth/context/AuthContext";
import { learningApi } from "@/features/learning/api/learning-api";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";
import type { ChatMessage } from "@/types/learning";

interface ChatClass { id: string; name: string; code: string }

export function ChatScreen() {
  const { user, accessToken } = useAuth();
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [content, setContent] = useState("");
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const classesState = useAsyncData(async (): Promise<ChatClass[]> => {
    if (!accessToken || !user) return [];
    if (user.role === "STUDENT") {
      const courses = await learningApi.getStudentCourses(accessToken);
      return Array.from(new Map(courses.map((course) => [course.schoolClass.id, course.schoolClass])).values());
    }
    if (user.role === "TEACHER") return learningApi.getTeacherClasses(accessToken);
    return [];
  }, [accessToken, user?.role]);

  useEffect(() => {
    if (!selectedClassId && classesState.data?.[0]) setSelectedClassId(classesState.data[0].id);
  }, [classesState.data, selectedClassId]);

  const messagesState = useAsyncData(
    () => accessToken && selectedClassId ? learningApi.getChatMessages(accessToken, selectedClassId) : Promise.resolve([]),
    [accessToken, selectedClassId],
  );
  useEffect(() => { setMessages(messagesState.data ?? []); }, [messagesState.data]);

  useEffect(() => {
    if (!accessToken || !selectedClassId) return;
    const socket = io(`${env.socketUrl}/class-chat`, { transports: ["websocket"], auth: { token: accessToken } });
    socketRef.current = socket;
    socket.on("connect", () => { setConnected(true); socket.emit("class:join", { classId: selectedClassId }); });
    socket.on("disconnect", () => setConnected(false));
    socket.on("class:message", (message: ChatMessage) => setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]));
    return () => { socket.emit("class:leave", { classId: selectedClassId }); socket.disconnect(); socketRef.current = null; };
  }, [accessToken, selectedClassId]);

  const selectedClass = useMemo(() => classesState.data?.find((item) => item.id === selectedClassId), [classesState.data, selectedClassId]);

  function sendMessage() {
    const value = content.trim();
    if (!value || !selectedClassId || !socketRef.current?.connected) return;
    socketRef.current.emit("class:message", { classId: selectedClassId, content: value, attachments: [] });
    setContent("");
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.select({ ios: "padding", android: undefined })} keyboardVerticalOffset={8}>
      <Screen className="pt-4">
        <View className="px-5"><AppHeader eyebrow={connected ? "Đang trực tuyến" : "Trao đổi theo lớp"} title="Thảo luận" /></View>
        {classesState.isLoading ? <ScreenState loading /> : classesState.error ? <ScreenState icon="wifi-off" title="Không thể tải lớp học" message={classesState.error} onRetry={() => void classesState.reload()} /> : !classesState.data?.length ? <ScreenState icon="message-circle" title="Chưa có phòng thảo luận" message="Bạn cần thuộc một lớp học để tham gia trao đổi." /> : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-5 py-5">
              {classesState.data.map((item) => <Pressable key={item.id} onPress={() => setSelectedClassId(item.id)} className={`min-h-11 justify-center rounded-full px-4 ${selectedClassId === item.id ? "bg-brand-600" : "bg-white shadow-sm"}`}><Text className={`text-sm font-bold ${selectedClassId === item.id ? "text-white" : "text-muted"}`}>{item.code}</Text></Pressable>)}
            </ScrollView>
            <View className="mx-5 mb-3 flex-row items-center gap-2"><View className={`size-2 rounded-full ${connected ? "bg-emerald-400" : "bg-slate-300"}`} /><Text className="text-sm text-muted">{selectedClass?.name} · {connected ? "Kết nối ổn định" : "Đang kết nối"}</Text></View>
            <ScrollView className="flex-1" contentContainerClassName="gap-5 px-5 pb-5" showsVerticalScrollIndicator={false}>
              {messagesState.isLoading ? <ScreenState loading /> : messagesState.error ? <ScreenState title="Chưa tải được tin nhắn" message={messagesState.error} onRetry={() => void messagesState.reload()} /> : messages.length ? messages.map((message) => <MessageBubble key={message.id} message={message} mine={message.senderId === user?.id} />) : <ScreenState icon="message-circle" title="Bắt đầu câu chuyện" message="Hãy gửi lời chào hoặc đặt câu hỏi cho lớp." />}
            </ScrollView>
            <View className="flex-row items-end gap-3 bg-canvas px-5 pb-28 pt-3">
              <TextInput value={content} onChangeText={setContent} placeholder="Viết tin nhắn..." placeholderTextColor={colors.subtle} multiline className="max-h-28 min-h-12 flex-1 rounded-3xl bg-white px-4 py-3 text-base text-ink shadow-sm" />
              <Pressable accessibilityLabel="Gửi tin nhắn" onPress={sendMessage} disabled={!content.trim() || !connected} className={`size-12 items-center justify-center rounded-full shadow-sm ${content.trim() && connected ? "bg-brand-600" : "bg-slate-200"}`}><Feather name="arrow-up" size={20} color={colors.white} /></Pressable>
            </View>
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function MessageBubble({ message, mine }: { message: ChatMessage; mine: boolean }) {
  return <View className={`flex-row items-end gap-3 ${mine ? "justify-end" : ""}`}>{!mine ? <Avatar name={message.sender.fullName} imageUrl={message.sender.avatarUrl} size="sm" /> : null}<View className={`max-w-[84%] ${mine ? "items-end" : "items-start"}`}><Text className="mb-1 px-1 text-xs font-semibold text-subtle">{mine ? "Bạn" : message.sender.fullName}</Text><View className={`rounded-3xl px-4 py-3 ${mine ? "bg-brand-600" : "bg-white shadow-sm"}`}><Text className={`text-base leading-6 ${mine ? "text-white" : "text-ink"}`}>{message.content}</Text></View><Text className="mt-1 px-1 text-xs text-subtle">{formatTime(message.createdAt)}</Text></View></View>;
}
function formatTime(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(date); }
