import { useMemo, useRef, useState, type ReactNode } from "react";
import { PanResponder, Platform, ScrollView, StyleSheet, View } from "react-native";

// Android's inner vertical ScrollView can prevent its horizontal parent from
// receiving a drag. Capture horizontal drags in JS and move the native viewport;
// leave vertical gestures and taps to the normal native responder system.
export function CalendarScrollArea({ children, width }: { children: ReactNode; width: number }) {
  const horizontal = useRef<ScrollView>(null);
  const viewportWidth = useRef(0);
  const offset = useRef(0);
  const dragStart = useRef(0);
  const [draggingHorizontally, setDraggingHorizontally] = useState(false);
  const isAndroid = Platform.OS === "android";
  const pan = useMemo(() => {
    const clamp = (value: number) => Math.max(0, Math.min(value, Math.max(0, width - viewportWidth.current)));
    const scrollTo = (value: number, animated: boolean) => {
      offset.current = clamp(value);
      horizontal.current?.scrollTo({ x: offset.current, y: 0, animated });
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        isAndroid && Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderGrant: () => {
        dragStart.current = offset.current;
        scrollTo(offset.current, false);
        setDraggingHorizontally(true);
      },
      // Content follows the finger; the viewport offset moves in the opposite direction.
      onPanResponderMove: (_, gesture) => scrollTo(dragStart.current - gesture.dx, false),
      onPanResponderRelease: (_, gesture) => {
        scrollTo(dragStart.current - gesture.dx - gesture.vx * 140, true);
        setDraggingHorizontally(false);
      },
      onPanResponderTerminate: () => setDraggingHorizontally(false),
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
    });
  }, [width, isAndroid]);

  return <View style={styles.viewport} onLayout={(event) => { viewportWidth.current = event.nativeEvent.layout.width; }} {...(isAndroid ? pan.panHandlers : {})}>
    <ScrollView
      ref={horizontal}
      horizontal
      nestedScrollEnabled
      scrollEnabled={!isAndroid}
      showsHorizontalScrollIndicator
      persistentScrollbar
      scrollEventThrottle={16}
      onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.x; }}
      style={styles.horizontal}
    >
      <ScrollView
        nestedScrollEnabled
        scrollEnabled={!draggingHorizontally}
        showsVerticalScrollIndicator
        persistentScrollbar
        stickyHeaderIndices={[0]}
        style={[styles.table, { width }]}
      >
        {children}
      </ScrollView>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  viewport: { height: 340, overflow: "hidden" },
  horizontal: { flex: 1 },
  table: { height: 330, flexGrow: 0, flexShrink: 0 },
});
