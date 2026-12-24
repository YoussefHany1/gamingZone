import React, { memo, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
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
import { EMPTY_PLATFORMS, MAX_DOTS_PER_DAY } from "./calendarUtils";

type DotsProps = { count: number; highlighted: boolean };

/**
 * Density marker under a day number: one dot per release, capped at
 * `MAX_DOTS_PER_DAY`. Purely decorative — the accessible name comes from the
 * day cell itself, which carries the real total.
 */
export const ReleaseDots = memo<DotsProps>(({ count, highlighted }) => {
  const shown = Math.min(count, MAX_DOTS_PER_DAY);

  const styles = useThemeStyles((c) => ({
    dot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: c.textMuted,
    },
    dotHighlighted: {
      backgroundColor: c.backgroundDeep,
    },
    dotsRow: {
      flexDirection: "row",
      gap: 3,
      height: 5,
      marginTop: 3,
      alignItems: "center",
    },
  }));

  if (shown === 0) return <View style={styles.dotsRow} />;

  return (
    <View style={styles.dotsRow}>
      {Array.from({ length: shown }, (_, i) => (
        <View key={i} style={[styles.dot, highlighted && styles.dotHighlighted]} />
      ))}
    </View>
  );
});
ReleaseDots.displayName = "ReleaseDots";

// ─── Row ──────────────────────────────────────────────────────────────────────

type DayGameRowProps = { game: Game };

export const DayGameRow = memo<DayGameRowProps>(({ game }) => {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const colors = useThemeColors();
  const [coverLoading, setCoverLoading] = useState(true);

  // Minute precision is plenty for a calendar row, and keeps the home screen
  // from re-rendering every row every second (see useCountdown's own notes).
  const timeLeft = useCountdown(game.first_release_date, 60_000);

  const styles = useThemeStyles((c) => ({
    gameRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 8,
    },
    rowCover: {
      width: 46,
      height: 46,
      borderRadius: 10,
      backgroundColor: c.accent,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    rowCoverImage: {
      width: "100%",
      height: "100%",
    },
    rowInfo: {
      flex: 1,
      marginLeft: 10,
    },
    rowTitle: {
      color: c.text,
      fontSize: 14,
      fontWeight: "600",
    },
    rowMeta: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 4,
      gap: 8,
    },
    rowMetaText: {
      color: c.textMuted,
      fontSize: 11,
      flexShrink: 1,
    },
    statusPill: {
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderWidth: 1,
    },
    statusPillSoon: {
      backgroundColor: c.surface,
      borderColor: c.accent,
    },
    // Release state is a status signal, so the "live" green stays fixed (a
    // semantic color, not a palette surface); "soon" follows the accent so it
    // stays legible in every theme.
    statusPillLive: {
      backgroundColor: "#6FD08C26",
      borderColor: "#6FD08C80",
    },
    statusPillPast: {
      backgroundColor: "transparent",
      borderColor: c.accent,
    },
    statusText: {
      fontSize: 10,
      fontWeight: "700",
    },
    statusTextSoon: {
      color: c.accentText,
    },
    statusTextLive: {
      color: "#6FD08C",
    },
    statusTextPast: {
      color: c.textMuted,
    },
  }));

  // useCountdown returns null for any past timestamp, so distinguish "already
  // released" from "releases today" — the window looks 7 days back.
  const isPast = useMemo(
    () =>
      game.first_release_date !== undefined &&
      game.first_release_date * 1000 < Date.now(),
    [game.first_release_date],
  );

  const handlePress = useCallback(() => {
    navigation.navigate("GameDetails", { gameID: game.id });
  }, [navigation, game.id]);

  const platforms = useMemo(() => game.platforms ?? EMPTY_PLATFORMS, [game.platforms]);

  let statusLabel: React.ReactNode;
  if (timeLeft) {
    statusLabel = (
      <View style={[styles.statusPill, styles.statusPillSoon]}>
        <CustomText style={[styles.statusText, styles.statusTextSoon]}>
          {`${t("games.list.mostAnticipated.countdown.days")} ${timeLeft.days} · ${t(
            "games.list.mostAnticipated.countdown.hours",
          )} ${timeLeft.hours}`}
        </CustomText>
      </View>
    );
  } else {
    statusLabel = (
      <View
        style={[
          styles.statusPill,
          isPast ? styles.statusPillPast : styles.statusPillLive,
        ]}
      >
        <CustomText
          style={[
            styles.statusText,
            isPast ? styles.statusTextPast : styles.statusTextLive,
          ]}
        >
          {isPast ? t("home.releaseCalendar.released") : t("home.releaseCalendar.outNow")}
        </CustomText>
      </View>
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.gameRow, pressed && { opacity: 0.85 }]}
      onPress={handlePress}
      android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
      accessibilityRole="button"
    >
      <View style={styles.rowCover}>
        {coverLoading && (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <ActivityIndicator size="small" color={colors.onAccent} />
          </View>
        )}
        <AppImage
          source={
            game.cover?.image_id
              ? { uri: igdbImageUrl(game.cover.image_id, "cover_med") }
              : require("@/assets/image-not-found.webp")
          }
          {...(game.cover?.image_id
            ? { placeholder: { uri: igdbImageUrl(game.cover.image_id, "thumb") } }
            : {})}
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
        <CustomText style={styles.rowTitle} numberOfLines={2}>
          {game.name}
        </CustomText>

        <View style={styles.rowMeta}>
          {platforms.length > 0 ? (
            <CustomText style={styles.rowMetaText} numberOfLines={1}>
              {platforms
                .slice(0, 3)
                .map((p) => p.abbreviation ?? p.name)
                .join(" · ")}
            </CustomText>
          ) : (
            <View />
          )}
          {statusLabel}
        </View>
      </View>
    </Pressable>
  );
});
DayGameRow.displayName = "DayGameRow";

// ─── Day cell ─────────────────────────────────────────────────────────────────

type DayCellProps = {
  dayKey: string;
  dayNumber: number;
  /** Column within the week, 0 = Monday. Drives the weekend tint. */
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
  ({
    dayKey,
    dayNumber,
    column,
    inMonth,
    inWindow,
    isSelected,
    isToday,
    releaseCount,
    accessibilityLabel,
    onSelect,
  }) => {
    // Adjacent-month days inside the window stay tappable — a release that
    // falls on the 1st of next month is still useful to open from here.
    const cellOpacity = !inWindow ? 0.25 : inMonth ? 1 : 0.55;

    const styles = useThemeStyles((c) => ({
      dayCell: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
      },
      dayCellWeekend: {
        backgroundColor: c.accentSurface,
      },
      dayCircle: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: "center",
        justifyContent: "center",
      },
      dayCircleSelected: {
        backgroundColor: c.text,
        borderRadius: 100,
      },
      dayCircleToday: {
        borderWidth: 1.5,
        borderColor: c.textMuted,
      },
      dayText: {
        color: c.text,
        fontSize: 14,
      },
      // Inverted pair: the selected day is a `text` fill with a `backgroundDeep` label.
      dayTextSelected: {
        color: c.backgroundDeep,
        fontWeight: "bold",
      },
      dayTextToday: {
        color: c.textMuted,
        fontWeight: "bold",
      },
    }));

    return (
      <Pressable
        style={({ pressed }) => [
          styles.dayCell,
          { opacity: cellOpacity },
          // Printed calendars shade Saturday and Sunday; 5 and 6 are the last
          // two Monday-first columns.
          inMonth && column >= 5 && styles.dayCellWeekend,
          pressed && { opacity: cellOpacity * 0.7 },
        ]}
        onPress={() => onSelect(dayKey)}
        disabled={!inWindow}
        hitSlop={{ top: 1, bottom: 1, left: 1, right: 1 }}
        android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: isSelected, disabled: !inWindow }}
      >
        <View
          style={[
            styles.dayCircle,
            isSelected && styles.dayCircleSelected,
            !isSelected && isToday && styles.dayCircleToday,
          ]}
        >
          <CustomText
            style={[
              styles.dayText,
              isSelected && styles.dayTextSelected,
              !isSelected && isToday && styles.dayTextToday,
            ]}
          >
            {dayNumber}
          </CustomText>
        </View>

        <ReleaseDots count={releaseCount} highlighted={isSelected} />
      </Pressable>
    );
  },
);
DayCell.displayName = "DayCell";

// ─── Main ─────────────────────────────────────────────────────────────────────

