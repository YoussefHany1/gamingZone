import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Pressable, StyleSheet, I18nManager } from "react-native";
import { useTranslation } from "react-i18next";
import { CalendarX, ChevronLeft, ChevronRight } from "lucide-react-native";
import CustomText from "@/src/components/CustomText";
import SectionTitle from "@/src/components/SectionTitle";
import ErrorState from "@/src/components/ErrorState";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import useCachedData from "@/src/hooks/useCachedData";
import { fetchReleaseCalendarGames } from "@/src/services/api/igdbApi";
import type { Game } from "@/src/types/sharedTypes";
import SkeletonReleaseCalendar from "../skeleton/SkeletonReleaseCalendar";
import {
  DAY_SECONDS,
  currentUtcMonth,
  monthGridUtc,
  parseDayKey,
  shiftMonth,
  todayUtcMidnight,
  utcDayKey,
} from "../lib/calendarDates";

// ─── Constants ────────────────────────────────────────────────────────────────

import {
  EMPTY_GAMES,
  MAX_ROWS_PER_DAY,
  NEXT_ICON,
  PREV_ICON,
  TTL_MS,
  longDayLabel,
  monthLabel,
  resolveLocale,
  weekdayLabels,
  windowForToday,
} from "./releaseCalendar/calendarUtils";
import { DayCell, DayGameRow } from "./releaseCalendar/ReleaseCalendarParts";

type ReleaseCalendarProps = {
  /**
   * Bumped by HomeScreen on pull-to-refresh, which drives `refetch(true)`.
   *
   * The section deliberately does NOT remount on refresh: remounting would
   * re-run useCachedData's mount effect with forceRefresh=false, falling back
   * to the cached (stale) payload instead of hitting the network.
   */
  refreshToken?: number | undefined;
};

function ReleaseCalendar({
  refreshToken = 0,
}: ReleaseCalendarProps): React.ReactElement | null {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();

  const locale = useMemo(() => resolveLocale(i18n.language), [i18n.language]);
  const weekdayNames = useMemo(
    () => weekdayLabels(i18n.language, locale),
    [i18n.language, locale],
  );

  const [view, setView] = useState(currentUtcMonth);
  const [todayKey] = useState(() => utcDayKey(todayUtcMidnight()));
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const styles = useThemeStyles((c) => ({
    container: {
      marginVertical: 10,
      paddingHorizontal: 18,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerText: {
      flex: 1,
      marginRight: 10,
    },
    todayButton: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.accentBorder,
      backgroundColor: c.surface,
      marginBottom: 14,
    },
    todayButtonText: {
      color: c.accentText,
      fontSize: 12,
      fontWeight: "700",
      letterSpacing: 0.5,
      textTransform: "uppercase",
    },
    card: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.backgroundDeep,
      paddingHorizontal: 10,
      paddingBottom: 10,
      overflow: "hidden",
    },
    monthNav: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
    },
    navButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.accent,
    },
    monthLabel: {
      flex: 1,
      color: c.text,
      fontSize: 18,
      fontWeight: "700",
      textAlign: "center",
      letterSpacing: 0.3,
    },
    weekdayHeader: {
      flexDirection: "row",
      paddingVertical: 7,
      marginBottom: 2,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: c.border,
    },
    weekdayCell: {
      flex: 1,
      alignItems: "center",
    },
    weekdayCellWeekend: {
      backgroundColor: c.accentSurface,
      borderRadius: 6,
    },
    weekdayText: {
      color: c.textMuted,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 0.6,
      textTransform: "uppercase",
    },
    grid: {
      flexDirection: "column",
    },
    weekRow: {
      flexDirection: "row",
      height: 46,
    },
    weekRowRule: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    dayPanel: {
      marginTop: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.background,
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: 4,
    },
    dayPanelHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingBottom: 10,
      marginBottom: 2,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    dayPanelTitle: {
      flex: 1,
      color: c.text,
      fontSize: 15,
      fontWeight: "700",
      marginRight: 10,
    },
    dayPanelCount: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: c.surface,
    },
    dayPanelCountDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: c.textMuted,
    },
    dayPanelCountText: {
      color: c.text,
      fontSize: 12,
      fontWeight: "700",
    },
    list: {
      marginTop: 4,
    },
    moreText: {
      color: c.textMuted,
      fontSize: 12,
      marginTop: 10,
      marginBottom: 4,
      textAlign: "center",
    },
    emptyDay: {
      paddingVertical: 24,
      alignItems: "center",
      gap: 8,
    },
    emptyDayText: {
      color: c.textMuted,
      fontSize: 13,
      textAlign: "center",
    },
  }));

  // Re-derived on refresh so a pull-to-refresh also re-targets the current UTC
  // day, not whatever day the window was first built on.
  const win = useMemo(() => {
    void refreshToken;
    return windowForToday(todayUtcMidnight());
  }, [refreshToken]);

  // Same anchoring as `win`, so "Today" returns to the month the window was
  // built for. Memoised because `setView` needs a stable object to avoid
  // re-rendering on every pass.
  const currentMonth = useMemo(() => {
    void refreshToken;
    return currentUtcMonth();
  }, [refreshToken]);

  const fromKey = useMemo(() => utcDayKey(win.from), [win.from]);
  const toKey = useMemo(() => utcDayKey(win.to), [win.to]);

  const fetchWindow = useCallback(
    () => fetchReleaseCalendarGames(win.from, win.to),
    [win.from, win.to],
  );

  // Scoped to the UTC day: opening the app tomorrow is then an automatic cache
  // miss rather than a stale window inherited from yesterday.
  const cacheKey = `GAMES_CACHE_RELEASE_CALENDAR_${todayKey}`;

  const { data, isLoading, error, errorKind, isRefetching, refetch } = useCachedData<Game[]>(
    cacheKey,
    fetchWindow,
    [],
    TTL_MS,
  );

  // Pull-to-refresh has to force past the TTL. The first run is skipped: the
  // hook's own mount effect already fetches, and calling refetch here too would
  // double the request on every screen open.
  const isFirstToken = useRef(true);
  useEffect(() => {
    if (isFirstToken.current) {
      isFirstToken.current = false;
      return;
    }
    refetch(true);
  }, [refreshToken, refetch]);

  const grid = useMemo(() => monthGridUtc(view.year, view.month), [view]);

  // Rows, not a flat wrap: the hairline between weeks is what makes a grid read
  // as a calendar rather than a list of numbers. `monthGridUtc` always returns
  // 42 cells, so this is always six rows.
  const weeks = useMemo(() => {
    const rows: string[][] = [];
    for (let i = 0; i < grid.length; i += 7) rows.push(grid.slice(i, i + 7));
    return rows;
  }, [grid]);

  const gamesByDay = useMemo(() => {
    const map: Record<string, Game[]> = {};
    for (const game of data ?? []) {
      if (!game.first_release_date) continue;
      const key = utcDayKey(game.first_release_date);
      (map[key] ??= []).push(game);
    }
    // The server returns one flat date-ascending list, so ordering *within* a
    // day is arbitrary. Rank by hype then rating so the visible slice leads
    // with the notable games rather than whichever IGDB returned first.
    for (const list of Object.values(map)) {
      list.sort(
        (a, b) =>
          (b.hypes ?? 0) - (a.hypes ?? 0) ||
          (b.total_rating ?? 0) - (a.total_rating ?? 0),
      );
    }
    return map;
  }, [data]);

  const handlePrevMonth = useCallback(() => {
    setView((v) => shiftMonth(v.year, v.month, -1));
  }, []);

  const handleNextMonth = useCallback(() => {
    setView((v) => shiftMonth(v.year, v.month, 1));
  }, []);

  const handleSelect = useCallback((key: string) => setSelectedKey(key), []);

  // Paging to a month outside the fetched window leaves the previous selection
  // stranded. Detect that so the list doesn't show one day's games under an
  // unrelated month header.
  const selectedInWindow = selectedKey >= fromKey && selectedKey <= toKey;

  const selectedGames = selectedInWindow
    ? (gamesByDay[selectedKey] ?? EMPTY_GAMES)
    : EMPTY_GAMES;
  const visibleGames = selectedGames.slice(0, MAX_ROWS_PER_DAY);
  const hiddenCount = selectedGames.length - visibleGames.length;

  // Paging away from the current month offers a way back, the way a paper
  // calendar's "today" marker would.
  const isViewingCurrentMonth =
    view.year === currentMonth.year && view.month === currentMonth.month;
  const handleGoToToday = useCallback(() => {
    setView(currentMonth);
    setSelectedKey(todayKey);
  }, [currentMonth, todayKey]);

  // A screen reader announces the plain date rather than a bare "7", and the
  // total so the dot cluster isn't the only signal of a busy day.
  const dayLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const key of grid) {
      const { year, month, day } = parseDayKey(key);
      const total = gamesByDay[key]?.length ?? 0;
      map[key] =
        total > 0
          ? `${longDayLabel(locale, year, month, day)}, ${total}`
          : longDayLabel(locale, year, month, day);
    }
    return map;
  }, [grid, gamesByDay, locale]);

  const selectedLabel = useMemo(() => {
    const { year, month, day } = parseDayKey(selectedKey);
    return longDayLabel(locale, year, month, day);
  }, [selectedKey, locale]);

  if (isLoading && !data) return <SkeletonReleaseCalendar />;

  const hasError = !!error || (errorKind !== "none" && (!data || data.length === 0));

  if (hasError && (!data || data.length === 0)) {
    return (
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <SectionTitle
              title={t("home.releaseCalendar.title")}
              subtitle={t("home.releaseCalendar.subtitle")}
              fontSize={24}
            />
          </View>
        </View>
        <View style={styles.card}>
          <ErrorState
            message={
              errorKind === "offline" ? t("common.noInternet") : t("games.list.serverError")
            }
            onRetry={() => refetch(true)}
            retrying={isRefetching}
            showContactButton={errorKind !== "offline"}
          />
        </View>
      </View>
    );
  }

  if (!isLoading && (!data || data.length === 0)) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <SectionTitle
            title={t("home.releaseCalendar.title")}
            subtitle={t("home.releaseCalendar.subtitle")}
            fontSize={24}
          />
        </View>

        {isViewingCurrentMonth ? null : (
          <Pressable
            style={({ pressed }) => [styles.todayButton, pressed && { opacity: 0.7 }]}
            onPress={handleGoToToday}
            hitSlop={{ top: 9, bottom: 9 }}
            android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
            accessibilityRole="button"
            accessibilityLabel={t("home.releaseCalendar.today")}
          >
            <CustomText style={styles.todayButtonText}>
              {t("home.releaseCalendar.today")}
            </CustomText>
          </Pressable>
        )}
      </View>

      {/* ── The month sheet ── */}
      <View style={styles.card}>
        <View style={styles.monthNav}>
          <Pressable
            style={({ pressed }) => [styles.navButton, pressed && { opacity: 0.7 }]}
            onPress={handlePrevMonth}
            hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
            android_ripple={{ color: "rgba(255,255,255,0.18)", borderless: true, radius: 17 }}
            accessibilityRole="button"
            accessibilityLabel={t("home.releaseCalendar.previousMonth")}
          >
            <PREV_ICON size={20} color={colors.onAccent} />
          </Pressable>

          <CustomText style={styles.monthLabel} numberOfLines={1}>
            {monthLabel(locale, view.year, view.month)}
          </CustomText>

          <Pressable
            style={({ pressed }) => [styles.navButton, pressed && { opacity: 0.7 }]}
            onPress={handleNextMonth}
            hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
            android_ripple={{ color: "rgba(255,255,255,0.18)", borderless: true, radius: 17 }}
            accessibilityRole="button"
            accessibilityLabel={t("home.releaseCalendar.nextMonth")}
          >
            <NEXT_ICON size={20} color={colors.onAccent} />
          </Pressable>
        </View>

        <View style={styles.weekdayHeader}>
          {weekdayNames.map((name, i) => (
            <View
              key={`${name}-${i}`}
              style={[styles.weekdayCell, i >= 5 && styles.weekdayCellWeekend]}
            >
              <CustomText style={styles.weekdayText}>{name}</CustomText>
            </View>
          ))}
        </View>

        <View style={styles.grid}>
          {weeks.map((week, rowIndex) => (
            <View
              key={week[0] ?? rowIndex}
              style={[styles.weekRow, rowIndex < weeks.length - 1 && styles.weekRowRule]}
            >
              {week.map((key, column) => {
                const { year: y, month: m, day: d } = parseDayKey(key);
                return (
                  <DayCell
                    key={key}
                    dayKey={key}
                    dayNumber={d}
                    column={column}
                    inMonth={y === view.year && m === view.month + 1}
                    inWindow={key >= fromKey && key <= toKey}
                    isSelected={key === selectedKey}
                    isToday={key === todayKey}
                    releaseCount={gamesByDay[key]?.length ?? 0}
                    accessibilityLabel={dayLabels[key] ?? `${y}-${m}-${d}`}
                    onSelect={handleSelect}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {/* ── The selected day ── */}
      <View style={styles.dayPanel}>
        <View
          style={styles.dayPanelHeader}
          // One announcement for the whole header: a screen reader otherwise
          // reads the date, then a bare "5" with no idea what it counts.
          accessible
          accessibilityLabel={`${selectedLabel}, ${selectedInWindow ? selectedGames.length : 0}`}
        >
          <CustomText style={styles.dayPanelTitle} numberOfLines={1}>
            {selectedLabel}
          </CustomText>
          <View style={styles.dayPanelCount}>
            <View style={styles.dayPanelCountDot} />
            <CustomText style={styles.dayPanelCountText}>
              {selectedInWindow ? selectedGames.length : 0}
            </CustomText>
          </View>
        </View>

        {visibleGames.length > 0 ? (
          <View style={styles.list}>
            {visibleGames.map((game) => (
              <DayGameRow key={game.id} game={game} />
            ))}

            {hiddenCount > 0 ? (
              <CustomText style={styles.moreText}>
                {t("home.releaseCalendar.moreCount", { count: hiddenCount })}
              </CustomText>
            ) : null}
          </View>
        ) : (
          <View style={styles.emptyDay}>
            <CalendarX size={26} color={colors.accentText} />
            <CustomText style={styles.emptyDayText}>
              {selectedInWindow && (data?.length ?? 0) > 0
                ? t("home.releaseCalendar.noReleases")
                : t("home.releaseCalendar.noReleasesInRange")}
            </CustomText>
          </View>
        )}
      </View>
    </View>
  );
}

export default ReleaseCalendar;

// ─── Styles ───────────────────────────────────────────────────────────────────
