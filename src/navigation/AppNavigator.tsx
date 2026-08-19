import { LoginScreen } from "@/features/auth/screens/LoginScreen";
import { SplashScreen } from "@/features/auth/screens/SplashScreen";
import { useAuth } from "@/features/auth/context/AuthContext";
import { HomeScreen } from "@/features/home/screens/HomeScreen";

export function AppNavigator() {
  const { user, isRestoring } = useAuth();

  if (isRestoring) return <SplashScreen />;
  return user ? <HomeScreen /> : <LoginScreen />;
}
