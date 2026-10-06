import "./global.css";

import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Inter_800ExtraBold } from "@expo-google-fonts/inter/800ExtraBold";
import { Inter_900Black } from "@expo-google-fonts/inter/900Black";
import { useFonts } from "@expo-google-fonts/inter/useFonts";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AlertDialogHost } from "@/components/ui/AlertDialogHost";
import { AppNavigator } from "@/navigation/AppNavigator";
import { StudentAccessProvider } from "@/features/student/components/StudentAccess";
import { AuthProvider } from "@/features/auth/context/AuthContext";
import { StudentNotificationsProvider } from "@/features/engagement/context/StudentNotifications";

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Inter_900Black,
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <StudentAccessProvider>
          <StudentNotificationsProvider>
            <AppNavigator />
          </StudentNotificationsProvider>
        </StudentAccessProvider>
      </AuthProvider>
      <AlertDialogHost />
    </SafeAreaProvider>
  );
}
