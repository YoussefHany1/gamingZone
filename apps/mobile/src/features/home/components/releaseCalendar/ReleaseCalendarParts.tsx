import React, { memo, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import AppImage from "@/src/components/AppImage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { HomeStackParamList } from "@/src/navigation/navigationTypes";
import { useTranslation } from "react-i18next";
import { igdbImageUrl } from "@gaming-zone/utils";
import CustomText from "@/src/components/CustomText";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import { useCountdown } from "@/src/hooks/useCountdown";
import type { Game } from "@/src/types/sharedTypes";
import { MAX_DOTS_PER_DAY, EMPTY_PLATFORMS } from "./calendarUtils";

type DotsProps = { count: number; highlighted: boolean };

export const ReleaseDots = memo<DotsProps>(({ count, highlighted }) => {
  const shown = Math.min(count, MAX_DOTS_PER_DAY);
  const styles = useThemeStyles((c) => ({
    dotsRow: {
      height: 8,
      marginTop: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
    },
    dot: { width: 4, height: 4, borderRadius: 2 },
    dotIdle: { backgroundColor: c.textMuted },
    dotHighlighted: { backgroundColor: c.backgroundDeep },
  }));

  return (
    <View style={styles.dotsRow}>
      {Array.from({ length: shown }).map((_, i) => (
        <View
          key={i}
          style={[styles.dot, highlighted ? styles.dotHighlighted : styles.dotIdle]}
        />
      ))}
    </View>
  );
});
ReleaseDots.displayName = "ReleaseDots";

type DayGameRowProps = { game: Game };

export const DayGameRow = memo<DayGameRowProps>(({ game }) => {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const colors = useThemeColors();
  const [coverLoading, setCoverLoading] = useState(true);
  const timeLeft = useCountdown(game.first_release_date, 60_000);

  const styles = useThemeStyles((c) => ({
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    rowCover: { width: 72, height: 96, borderRadius: 8, backgroundColor: c.surface, marginRight: 10, overflow: "hidden" },
    rowCoverImage: { width: "100%", height: "100%" },
    rowInfo: { flex: 1, justifyContent: "center", gap: 6 },
    rowTitle: { color: c.text, fontSize: 14, fontWeight: "700", lineHeight: 19 },
    rowMeta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    rowMetaText: { flex: 1, color: c.textMuted, fontSize: 11 },
    statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: c.accent, borderWidth: 1, borderColor: c.accentBorder },
    statusPillText: { color: c.text, fontSize: 10, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase" },
    statusPillMuted: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
    statusPillMutedText: { color: c.textMuted, fontSize: 10, fontWeight: "600", letterSpacing: 0.3, textTransform: "uppercase" },
    countdownRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    countdownValue: { color: c.accentText, fontSize: 11, fontWeight: "700" },
    countdownLabel: { color: c.textMuted, fontSize: 9, fontWeight: "500" },
    countdownSeparator: { color: c.textSubtle, fontSize: 11, fontWeight: "600", marginHorizontal: 1 },
    countdownSegment: { alignItems: "center", minWidth: 18 },
  }));

  const isPast = useMemo(
    () => (game.first_release_date ?? 0) < Math.floor(Date.now() / 1000),
    [game.first_release_date],
  );

  const handlePress = useCallback(() => {
    navigation.navigate("GameDetails", { gameID: game.id });
  }, [navigation, game.id]);

  const platforms = useMemo(() => game.platforms ?? EMPTY_PLATFORMS, [game.platforms]);

  let statusLabel: React.ReactNode = null;
  if (isPast) {
    statusLabel = (
      <View style={styles.statusPillMuted}>
        <CustomText style={styles.statusPillMutedText}>{t("home.releaseCalendar.released")}</CustomText>
      </View>
    );
  } else if (timeLeft) {
    const { days, hours, minutes } = timeLeft;
    statusLabel = (
      <View style={styles.countdownRow}>
        {days > 0 && (
          <>
            <View style={styles.countdownSegment}>
              <CustomText style={styles.countdownValue}>{days}</CustomText>
              <CustomText style={styles.countdownLabel}>{t("home.countdown.days")}</CustomText>
            </View>
            <CustomText style={styles.countdownSeparator}>:</CustomText>
          </>
        )}
        <View style={styles.countdownSegment}>
          <CustomText style={styles.countdownValue}>{String(hours).padStart(2, "0")}</CustomText>
          <CustomText style={styles.countdownLabel}>{t("home.countdown.hours")}</CustomText>
        </View>
        <CustomText style={styles.countdownSeparator}>:</CustomText>
        <View style={styles.countdownSegment}>
          <CustomText style={styles.countdownValue}>{String(minutes).padStart(2, "0")}</CustomText>
          <CustomText style={styles.countdownLabel}>{t("home.countdown.minutes")}</CustomText>
        </View>
      </View>
    );
  } else {
    statusLabel = (
      <View style={styles.statusPill}>
        <CustomText style={styles.statusPillText}>{t("home.releaseCalendar.upcoming")}</CustomText>
      </View>
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
      onPress={handlePress}
      android_ripple={{ color: "rgba(128,128,128,0.2)", borderless: false }}
      accessibilityRole="button"
      accessibilityLabel={game.name}
    >
      <View style={styles.rowCover}>
        {coverLoading && (
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, justifyContent: "center", alignItems: "center", backgroundColor: colors.surface, zIndex: 1 }}>
            <ActivityIndicator size="small" color={colors.accent} />
          </View>
        )}
        <AppImage
          source={game.cover?.image_id ? { uri: igdbImageUrl(game.cover.image_id, "cover_med") } : require("@/assets/image-not-found.webp")}
          {...(game.cover?.image_id ? { placeholder: { uri: igdbImageUrl(game.cover.image_id, "thumb") } } : {})}
          style={styles.rowCoverImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={game.cover?.image_id || String(game.id)}
          onLoadStart={() => setCoverLoading(true)}
          onLoad={() => setCoverLoading(false)}
          onError={() => setCoverLoading(false)}
        />
      </View>
      <View style={styles.rowInfo}>
        <CustomText style={styles.rowTitle} numberOfLines={2}>{game.name}</CustomText>
        <View style={styles.rowMeta}>
          {platforms.length > 0 ? (
            <CustomText style={styles.rowMetaText} numberOfLines={1}>
              {platforms.slice(0, 3).map((p) => p.abbreviation ?? p.name).join(" · ")}
            </CustomText>
          ) : <View />}
          {statusLabel}
        </View>
      </View>
    </Pressable>
  );
});
DayGameRow.displayName = "DayGameRow";

type DayCellProps = {
  dayKey: string;
  dayNumber: number;
  column: number;
  inMonth: boolean;
  inWindow: boolean;
  isSelected: boolean;
  isToday: boolean;
  releaseCount: number;
  accessibilityLabel: string;
  onSelect: (key: string) => void;
};

export const DayCell = memo<DayCellProps>(
  ({ dayKey, dayNumber, column, inMonth, inWindow, isSelected, isToday, releaseCount, accessibilityLabel, onSelect }) => {
    const cellOpacity = !inWindow ? 0.25 : inMonth ? 1 : 0.55;
    const styles = useThemeStyles((c) => ({
      dayCell: { flex: 1, alignItems: "center", justifyContent: "center" },
      dayCellWeekend: { backgroundColor: c.accentSurface },
      dayCircle: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
      dayCircleSelected: { backgroundColor: c.text, borderRadius: 100 },
      dayCircleToday: { borderWidth: 1.5, borderColor: c.textMuted },
      dayText: { color: c.text, fontSize: 14 },
      dayTextSelected: { color: c.backgroundDeep, fontWeight: "bold" },
      dayTextToday: { color: c.textMuted, fontWeight: "bold" },
    }));
    return (
      <Pressable
        style={({ pressed }) => [styles.dayCell, { opacity: cellOpacity }, inMonth && column >= 5 && styles.dayCellWeekend, pressed && { opacity: cellOpacity * 0.7 }]}
        onPress={() => onSelect(dayKey)}
        disabled={!inWindow}
        hitSlop={{ top: 1, bottom: 1, left: 1, right: 1 }}
        android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: isSelected, disabled: !inWindow }}
      >
        <View style={[styles.dayCircle, isSelected && styles.dayCircleSelected, !isSelected && isToday && styles.dayCircleToday]}>
          <CustomText style={[styles.dayText, isSelected && styles.dayTextSelected, !isSelected && isToday && styles.dayTextToday]}>{dayNumber}</CustomText>
        </View>
        <ReleaseDots count={releaseCount} highlighted={isSelected} />
      </Pressable>
    );
  },
);
DayCell.displayName = "DayCell";