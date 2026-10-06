import { useEffect, useState } from "react";
import { Modal, Platform, View } from "react-native";
import { subscribeDialogs, type AppDialog } from "@/lib/alert";
import { AppText as Text } from "./Typography";
import { AppButton } from "./AppButton";
export function AlertDialogHost() {
  const [dialog, setDialog] = useState<AppDialog | null>(null);
  useEffect(() => subscribeDialogs(setDialog), []);
  if (Platform.OS !== "web" || !dialog) return null;
  const [title, message, suppliedButtons] = dialog;
  const buttons = suppliedButtons?.length ? suppliedButtons : [{ text: "Đóng" }];
  return <Modal visible transparent animationType="fade" onRequestClose={() => setDialog(null)}><View className="flex-1 items-center justify-center bg-black/30 px-5"><View accessibilityRole="alert" className="w-full max-w-md gap-4 rounded-3xl bg-white p-6"><Text className="text-xl font-bold text-ink">{title}</Text>{message ? <Text className="text-base leading-7 text-muted">{message}</Text> : null}{buttons.map((button, i) => <AppButton key={i} label={button.text ?? "Đóng"} variant={button.style === "cancel" ? "secondary" : button.style === "destructive" ? "danger" : "primary"} onPress={() => { setDialog(null); button.onPress?.(); }} />)}</View></View></Modal>;
}
