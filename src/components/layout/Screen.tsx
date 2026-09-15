import { ScrollView, View, type ScrollViewProps, type ViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface ScreenProps extends ViewProps {
  scrollable?: boolean;
  scrollViewProps?: ScrollViewProps;
}

export function Screen({ children, scrollable = false, className = "", scrollViewProps, ...props }: ScreenProps) {
  if (scrollable) {
    return (
      <SafeAreaView className="flex-1 bg-canvas" edges={["top"]} {...props}>
        <ScrollView
          className="flex-1"
          contentContainerClassName={`px-5 pb-10 ${className}`}
          showsVerticalScrollIndicator={false}
          {...scrollViewProps}
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className={`flex-1 bg-canvas ${className}`} edges={["top"]}>
      <View className="flex-1" {...props}>
        {children}
      </View>
    </SafeAreaView>
  );
}
