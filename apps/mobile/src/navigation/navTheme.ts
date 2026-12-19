import { DarkTheme, DefaultTheme, type Theme } from "@react-navigation/native";
import type { ThemeColors } from "@/src/constants/colors";

export function buildNavTheme(isDark: boolean, colors: ThemeColors): Theme {
  const base = isDark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: isDark,
    colors: {
      ...base.colors,
      primary: colors.accentText,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      notification: colors.danger,
    },
  };
}