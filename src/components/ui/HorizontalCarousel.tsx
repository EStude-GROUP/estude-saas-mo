import { useRef, useState, type ReactNode } from "react";
import { Animated, View } from "react-native";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import { colors } from "@/theme/colors";

const TRACK_WIDTH = 56;

/**
 * Edge-to-edge horizontal list (inside the 20px screen gutter) with a short
 * progress bar underneath, so users can tell there is more to swipe to.
 * The bar is hidden when everything already fits.
 */
export function HorizontalCarousel({ children }: { children: ReactNode }) {
  const { primary } = useSchoolTheme();
  const scrollX = useRef(new Animated.Value(0)).current;
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);

  const ratio = content > 0 ? Math.min(1, viewport / content) : 1;
  const thumb = Math.max(14, TRACK_WIDTH * ratio);
  const maxScroll = Math.max(1, content - viewport);
  const translateX = scrollX.interpolate({
    inputRange: [0, maxScroll],
    outputRange: [0, TRACK_WIDTH - thumb],
    extrapolate: "clamp",
  });

  return (
    <View>
      <Animated.ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={(event) => setViewport(event.nativeEvent.layout.width)}
        onContentSizeChange={(width) => setContent(width)}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: true },
        )}
        style={{ marginHorizontal: -20, marginTop: 12 }}
        contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}
      >
        {children}
      </Animated.ScrollView>
      {ratio < 0.98 ? (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={{
            width: TRACK_WIDTH,
            height: 4,
            marginTop: 12,
            borderRadius: 2,
            alignSelf: "center",
            overflow: "hidden",
            backgroundColor: colors.line,
          }}
        >
          <Animated.View
            style={{
              width: thumb,
              height: 4,
              borderRadius: 2,
              backgroundColor: primary,
              transform: [{ translateX }],
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
