import { Pressable, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { Icon } from "@/components/ui/Icon";

import { Avatar } from "@/components/ui/Avatar";
import { colors } from "@/theme/colors";

interface AppHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  compactTitle?: boolean;
  /** White text and translucent buttons for use on the school-colour background. */
  inverse?: boolean;
  userName?: string;
  imageUrl?: string | null;
  onMenu?: () => void;
  onNotification?: () => void;
  unreadCount?: number;
  onAvatarPress?: () => void;
}

export function AppHeader({
  eyebrow,
  title,
  subtitle,
  compactTitle = false,
  inverse = false,
  userName,
  imageUrl,
  onMenu,
  onNotification,
  unreadCount = 0,
  onAvatarPress,
}: AppHeaderProps) {
  const iconColor = inverse ? colors.white : colors.ink;
  const buttonClass = inverse
    ? "border border-white/25 bg-white/15 active:bg-white/25"
    : "border border-line bg-white shadow-sm";
  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="min-w-0 flex-1">
        {eyebrow ? (
          <Text
            variant="label"
            className={inverse ? "text-white/75" : "font-semibold text-subtle"}
          >
            {eyebrow}
          </Text>
        ) : null}
        <Text
          variant={compactTitle ? "heading" : "title"}
          className={`mt-0.5 font-extrabold tracking-tight ${inverse ? "text-white" : "text-ink"}`}
          numberOfLines={compactTitle ? 2 : 1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            variant="label"
            className={`mt-1 ${inverse ? "font-medium text-white/80" : "font-semibold text-muted"}`}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View className="flex-row items-center gap-3">
        {onNotification ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              unreadCount ? `Thông báo, ${unreadCount} chưa đọc` : "Thông báo"
            }
            onPress={onNotification}
            className={`relative size-11 items-center justify-center rounded-2xl ${buttonClass}`}
          >
            <Icon name="bell" size={20} color={iconColor} />
            {unreadCount ? (
              <View
                className={`absolute right-1 top-1 min-h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 ${inverse ? "border border-white" : ""}`}
              >
                <Text className="text-[10px] font-bold leading-3 text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
        {userName ? (
          onAvatarPress ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mở hồ sơ"
              onPress={onAvatarPress}
              className="min-h-11 min-w-11 items-center justify-center"
            >
              <Avatar name={userName} imageUrl={imageUrl} size="sm" />
            </Pressable>
          ) : (
            <Avatar name={userName} imageUrl={imageUrl} size="sm" />
          )
        ) : null}
        {onMenu ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mở menu"
            onPress={onMenu}
            className={`size-11 items-center justify-center rounded-2xl ${buttonClass}`}
          >
            <Icon name="menu" size={20} color={iconColor} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
