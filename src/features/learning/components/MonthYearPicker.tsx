import { useState } from "react";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppText as Text, AppTextInput as TextInput } from "@/components/ui/Typography";
import { colors } from "@/theme/colors";

export function MonthYearPicker({ month, onChange, label }: { month: string; onChange: (month: string) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(month.slice(0, 4));
  const [number, setNumber] = useState(Number(month.slice(5)));
  const validYear = /^\d{4}$/.test(year) && Number(year) >= 1000;
  function close() { Keyboard.dismiss(); setOpen(false); }
  function adjustYear(amount: number) {
    const current = validYear ? Number(year) : Number(month.slice(0, 4));
    setYear(String(Math.max(1000, Math.min(9999, current + amount))));
  }
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Chọn tháng và năm" accessibilityState={{ expanded: open }} onPress={() => {
      setYear(month.slice(0, 4)); setNumber(Number(month.slice(5))); setOpen(true);
    }} accessibilityHint={`Đang xem năm ${month.slice(0, 4)}`} className="min-h-10 flex-row items-center rounded-lg px-1">
      <Text className="text-sm font-semibold text-ink">{label ?? `Tháng ${Number(month.slice(5))}`}</Text>
    </Pressable>
    {open ? <Modal transparent visible animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.overlay}>
        <Pressable accessibilityLabel="Đóng chọn tháng và năm" accessibilityRole="button" onPress={close} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal className="w-full max-w-sm rounded-2xl bg-white p-5">
          <Text accessibilityRole="header" className="text-base font-extrabold text-ink">Chọn tháng và năm</Text>
          <Text className="mb-2 mt-4 text-xs font-semibold text-muted">Năm</Text>
          <View className="flex-row items-center gap-2">
            <Pressable accessibilityRole="button" accessibilityLabel="Năm trước" onPress={() => adjustYear(-1)} className="size-11 items-center justify-center rounded-lg bg-slate-50"><Feather name="chevron-left" size={18} color={colors.muted} /></Pressable>
            <TextInput accessibilityLabel="Năm" value={year} onChangeText={(value) => setYear(value.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4} selectTextOnFocus className="h-11 flex-1 rounded-lg border border-line px-3 text-center text-base font-bold text-ink" />
            <Pressable accessibilityRole="button" accessibilityLabel="Năm sau" onPress={() => adjustYear(1)} className="size-11 items-center justify-center rounded-lg bg-slate-50"><Feather name="chevron-right" size={18} color={colors.muted} /></Pressable>
          </View>
          <View className="mt-4 gap-2">
            {Array.from({ length: 4 }, (_, row) => <View key={row} className="flex-row gap-2">
              {Array.from({ length: 3 }, (_, column) => row * 3 + column + 1).map((value) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={`Tháng ${value}`} accessibilityState={{ selected: value === number }} onPress={() => setNumber(value)} className={`min-h-11 flex-1 items-center justify-center rounded-lg ${value === number ? 'bg-brand-600' : 'bg-slate-50'}`}>
                <Text className={`text-xs font-semibold ${value === number ? 'text-white' : 'text-muted'}`}>Tháng {value}</Text>
              </Pressable>)}
            </View>)}
          </View>
          {!validYear ? <Text className="mt-2 text-xs text-red-600">Nhập năm gồm 4 chữ số, từ 1000 đến 9999.</Text> : null}
          <View className="mt-5 flex-row justify-end gap-2">
            <Pressable accessibilityRole="button" onPress={close} className="min-h-11 items-center justify-center rounded-lg px-4"><Text className="text-xs font-semibold text-muted">Hủy</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Xem lịch" disabled={!validYear} onPress={() => {
              if (validYear) { onChange(`${year}-${String(number).padStart(2, '0')}`); close(); }
            }} className={`min-h-11 items-center justify-center rounded-lg bg-brand-600 px-4 ${validYear ? '' : 'opacity-40'}`}><Text className="text-xs font-bold text-white">Xem lịch</Text></Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal> : null}
  </>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24, backgroundColor: "rgba(15, 23, 42, 0.4)" },
});
