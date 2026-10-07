import { Pressable, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { Feather } from "@expo/vector-icons";

import { Avatar } from "@/components/ui/Avatar";
import { colors } from "@/theme/colors";

interface AppHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  compactTitle?: boolean;
  userName?: string;
  imageUrl?: string | null;
  onMenu?: () => void;
  onNotification?: () => void;
  unreadCount?: number;
  onAvatarPress?: () => void;
}

export function AppHeader({ eyebrow, title, subtitle, compactTitle = false, userName, imageUrl, onMenu, onNotification, unreadCount = 0, onAvatarPress }: AppHeaderProps) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="min-w-0 flex-1">
        {eyebrow ? <Text className="text-sm font-semibold text-subtle">{eyebrow}</Text> : null}
        <Text className={`mt-0.5 font-extrabold tracking-tight text-ink ${compactTitle ? "text-xl" : "text-[26px]"}`} numberOfLines={compactTitle ? 2 : 1}>{title}</Text>
        {subtitle ? <Text className="mt-1 text-sm font-semibold text-muted">{subtitle}</Text> : null}
      </View>
      <View className="flex-row items-center gap-3">
        {onNotification ? (
          <Pressable accessibilityRole="button" accessibilityLabel={unreadCount ? `Thông báo, ${unreadCount} chưa đọc` : "Thông báo"} onPress={onNotification} className="relative size-11 items-center justify-center rounded-2xl border border-line bg-white shadow-sm">
            <Feather name="bell" size={20} color={colors.ink} />
            {unreadCount ? <View className="absolute right-1 top-1 min-h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1"><Text className="text-[10px] font-bold leading-3 text-white">{unreadCount > 9 ? "9+" : unreadCount}</Text></View> : null}
          </Pressable>
        ) : null}
        {userName ? onAvatarPress ? <Pressable accessibilityRole="button" accessibilityLabel="Mở hồ sơ" onPress={onAvatarPress} className="min-h-11 min-w-11 items-center justify-center"><Avatar name={userName} imageUrl={imageUrl} size="sm" /></Pressable> : <Avatar name={userName} imageUrl={imageUrl} size="sm" /> : null}
        {onMenu ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Mở menu" onPress={onMenu} className="size-11 items-center justify-center rounded-2xl bg-white shadow-sm">
            <Feather name="menu" size={20} color={colors.ink} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
