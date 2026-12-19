import React, { memo } from "react";
import { View } from "react-native";
import CustomText from "./CustomText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { WifiOff } from "lucide-react-native";
import { useNetworkStatus } from "@/src/hooks/useNetworkStatus";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";

const OfflineBanner = memo(() => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isOffline = useNetworkStatus();
  const colors = useThemeColors();
  const styles = useThemeStyles((c) => ({
    wrapper: {
      position: "absolute",
      left: 0,
      right: 0,
      zIndex: 1000,
      backgroundColor: c.warningSurface,
      borderBottomWidth: 1,
      borderBottomColor: c.warningBorder,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 6,
      paddingHorizontal: 12,
    },
    icon: {
      marginRight: 6,
    },
    text: {
      color: c.warning,
      fontSize: 12,
      fontWeight: "600",
      textAlign: "center",
    },
  }));

  if (!isOffline) return null;

  return (
    <View
      pointerEvents="none"
      style={[styles.wrapper, { top: insets.top }]}
      accessibilityRole="alert"
      accessibilityLabel={t("common.offlineBanner")}
    >
      <WifiOff size={14} color={colors.warning} style={styles.icon} />
      <CustomText style={styles.text}>{t("common.offlineBanner")}</CustomText>
    </View>
  );
});

OfflineBanner.displayName = "OfflineBanner";
export default OfflineBanner;
