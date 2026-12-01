import { createContext, useContext, useMemo, type ReactNode } from "react";
import { View } from "react-native";
import { vars } from "nativewind";
import { schoolPalette } from "@/theme/school-branding";
import type { School } from "@/types/school";

const ThemeContext = createContext({
  school: null as School | null,
  ...schoolPalette(),
});

export function SchoolTheme({
  school,
  children,
}: {
  school?: School | null;
  children: ReactNode;
}) {
  const theme = useMemo(
    () => ({ school: school ?? null, ...schoolPalette(school) }),
    [school],
  );
  return (
    <ThemeContext.Provider value={theme}>
      <View className="flex-1" style={vars(theme.variables)}>
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export const useSchoolTheme = () => useContext(ThemeContext);
