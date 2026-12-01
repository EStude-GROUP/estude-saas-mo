import { Pressable } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { AppText as Text } from "@/components/ui/Typography";
import { colors } from "@/theme/colors";

/** "Quay lại" pill used at the top of nested screens. */
export function BackButton({
  onPress,
  inverse = false,
  className = "",
}: {
  onPress: () => void;
  /** Translucent white style for use on the school-colour header. */
  inverse?: boolean;
  className?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Quay lại"
      onPress={onPress}
      className={`min-h-11 flex-row items-center gap-2 self-start rounded-full px-4 ${inverse ? "bg-white/15" : "bg-white"} ${className}`}
    >
      <Icon name="arrow-left" size={18} color={inverse ? "#ffffff" : colors.ink} />
      <Text
        variant="label"
        className={`font-bold ${inverse ? "text-white" : "text-ink"}`}
      >
        Quay lại
      </Text>
    </Pressable>
  );
}
