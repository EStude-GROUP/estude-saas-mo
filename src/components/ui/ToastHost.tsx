import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { subscribeToasts, type ToastKind, type ToastMessage } from "@/lib/toast";
import { colors } from "@/theme/colors";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import { AppText as Text } from "./Typography";

const kinds: Record<
  ToastKind,
  { icon: IconName; color: string; tint: string }
> = {
  success: { icon: "check-circle", color: colors.success, tint: "bg-emerald-50" },
  error: { icon: "alert-circle", color: colors.danger, tint: "bg-red-50" },
  info: { icon: "info", color: colors.brand[600], tint: "bg-brand-50" },
};

/** Shows one toast at a time at the top of the screen; a newer one replaces it. */
export function ToastHost() {
  const insets = useSafeAreaInsets();
  const theme = useSchoolTheme();
  const [current, setCurrent] = useState<ToastMessage | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(progress, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setCurrent(null);
    });
  }, [progress]);

  useEffect(
    () =>
      subscribeToasts((next) => {
        if (timer.current) clearTimeout(timer.current);
        progress.stopAnimation();
        progress.setValue(0);
        setCurrent(next);
        AccessibilityInfo.announceForAccessibility(
          next.message ? `${next.title}. ${next.message}` : next.title,
        );
        Animated.spring(progress, {
          toValue: 1,
          useNativeDriver: true,
          damping: 18,
          stiffness: 220,
        }).start();
        timer.current = setTimeout(hide, next.duration);
      }),
    [hide, progress],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (!current) return null;
  const kind = kinds[current.kind];
  const iconColor = current.kind === "info" ? theme.primary : kind.color;
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 top-0 items-center px-4"
      style={{ paddingTop: insets.top + 8 }}
    >
      <Animated.View
        style={{
          width: "100%",
          maxWidth: 560,
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [-24, 0],
              }),
            },
          ],
        }}
      >
        <Pressable
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          accessibilityHint="Chạm để đóng"
          onPress={hide}
          className="flex-row items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-lg"
        >
          <View
            className={`size-9 items-center justify-center rounded-full ${kind.tint}`}
          >
            <Icon name={kind.icon} size={18} color={iconColor} />
          </View>
          <View className="flex-1 justify-center gap-0.5 self-center">
            <Text variant="label" className="text-ink">
              {current.title}
            </Text>
            {current.message ? (
              <Text variant="caption" className="text-muted">
                {current.message}
              </Text>
            ) : null}
          </View>
          <Icon name="x" size={16} color={colors.subtle} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
