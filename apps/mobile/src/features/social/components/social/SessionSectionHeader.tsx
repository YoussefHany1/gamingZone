import React from "react";
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import CustomText from "@/src/components/CustomText";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";

export function SessionSectionHeader({
  icon: Icon,
  label,
  required = false,
  optionalBadge,
}: {
  icon: LucideIcon;
  label: string;
  required?: boolean;
  optionalBadge?: string;
}): React.ReactElement {
  const colors = useThemeColors();
  const styles = useThemeStyles((c) => ({
    sectionHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
    sectionLabel: { color: c.text, fontSize: 13, fontWeight: "800", letterSpacing: 0.2 },
    sectionRequired: { color: c.accent, fontSize: 13, fontWeight: "800" },
    optionalBadge: { color: c.textMuted, fontSize: 11, fontWeight: "600", marginLeft: "auto" },
  }));

  return (
    <View style={styles.sectionHeader}>
      <Icon size={14} color={colors.accent} />
      <CustomText style={styles.sectionLabel}>{label}</CustomText>
      {required ? <CustomText style={styles.sectionRequired}>*</CustomText> : null}
      {optionalBadge ? <CustomText style={styles.optionalBadge}>{optionalBadge}</CustomText> : null}
    </View>
  );
}