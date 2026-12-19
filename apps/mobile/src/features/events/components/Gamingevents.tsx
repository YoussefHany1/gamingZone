import { GestureScrollView } from "@/src/components/GestureScrollView";
import React, { useCallback, useRef, memo, useEffect } from "react";
import CustomText from "@/src/components/CustomText";
import { View, Pressable, StyleSheet, Dimensions } from "react-native";
import type { ListRenderItemInfo } from "@shopify/flash-list";
import { FlashList } from "@shopify/flash-list";
import AppImage from "@/src/components/AppImage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { LinearGradient } from "expo-linear-gradient";
import SkeletonGamingevents from "../skeleton/SkeletonGamingevents";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import SectionTitle from "@/src/components/SectionTitle";
import { useCountdown } from "@/src/hooks/useCountdown";
import type { TimeLeft } from "@/src/hooks/useCountdown";
import { formatEventDateShort, getEventStatus, igdbImageUrl } from "@gaming-zone/utils";
import type { EventStatus } from "@gaming-zone/utils";
import ErrorState from "@/src/components/ErrorState";
import useCachedData from "@/src/hooks/useCachedData";
import type { GamingEvent } from "@/src/types/sharedTypes";
import type { HomeStackParamList } from "@/src/navigation/AppNavigator";
import { fetchGamingEvents } from "@/src/services/api/igdbApi";

const { width } = Dimensions.get("window");
const CARD_WIDTH = width * 0.85;
const CARD_HEIGHT = 220;
const CARD_MARGIN = 10;
const CARD_ITEM_SIZE = CARD_WIDTH + CARD_MARGIN * 2;

const STORAGE_KEY = "GAMES_CACHE_EVENTS";

//  Pure functions

/** Builds a compact countdown string, e.g. "2d 4h 30m" or "45m". */
const formatCountdown = (timeUntil: TimeLeft, t: (key: string) => string): string => {
  const parts: string[] = [];
  if (timeUntil.days > 0) parts.push(`${timeUntil.days}${t("common.time.d")}`);
  if (timeUntil.hours > 0 || timeUntil.days > 0)
    parts.push(`${timeUntil.hours}${t("common.time.h")}`);
  if (timeUntil.minutes > 0 || timeUntil.hours > 0 || timeUntil.days > 0)
    parts.push(`${timeUntil.minutes}${t("common.time.m")}`);
  return parts.join(" ");
};

// EventCard

interface EventCardProps {
  item: GamingEvent;
}

const EventCard = memo<EventCardProps>(({ item }) => {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();

  const status: EventStatus = getEventStatus(item.start_time, item.end_time);
  const timeUntil = useCountdown(status === "upcoming" ? item.start_time : null);

  const itemRef = useRef(item);
  itemRef.current = item;
  const handlePress = useCallback((): void => {
    navigation.navigate("EventDetailsScreen", { event: itemRef.current });
  }, [navigation]);

  const colors = useThemeColors();

  const styles = useThemeStyles((c) => ({
    eventCard: {
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      marginHorizontal: CARD_MARGIN,
      borderRadius: 20,
      overflow: "hidden",
      position: "relative",
    },
    backgroundImage: {
      position: "absolute",
      width: "100%",
      height: "100%",
    },
    gradientOverlay: {
      position: "absolute",
      width: "100%",
      height: "100%",
    },
    contentContainer: { flex: 1, padding: 16 },
    topRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
    },
    liveBadge: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      gap: 6,
      elevation: 4,
      shadowColor: c.danger,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.6,
      shadowRadius: 4,
    },
    // The badge sits on the card art, so its text follows the scrim, not the theme.
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "#ffffff",
    },
    liveText: {
      color: "#ffffff",
      fontSize: 12,
      fontWeight: "bold",
      textTransform: "uppercase",
    },
    upcomingBadge: {
      backgroundColor: c.scrim,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.textMuted,
    },
    upcomingText: { color: c.text, fontSize: 11, fontWeight: "bold" },
    infoContainer: {
      gap: 8,
      justifyContent: "flex-end",
      flexGrow: 1,
      marginLeft: 4,
    },
    eventTitle: {
      color: c.text,
      fontSize: 20,
      fontWeight: "bold",
    },
    dateTimeRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    dateContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: c.scrim,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.textMuted,
    },
    dateText: { color: c.text, fontSize: 12, fontWeight: "600" },
    countdownContainer: {
      backgroundColor: c.scrim,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.textMuted,
    },
    countdownText: {
      color: c.text,
      fontSize: 12,
      fontWeight: "bold",
    },
    liveGlow: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: 20,
      borderWidth: 2,
      borderColor: c.danger,
      elevation: 10,
    },
  }));

  return (
    <Pressable
      style={({ pressed }) => [styles.eventCard, pressed && { opacity: 0.92 }]}
      onPress={handlePress}
      android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
      accessibilityRole="button"
    >
      <AppImage
        recyclingKey={item.event_logo?.image_id ?? ""}
        source={
          item.event_logo
            ? igdbImageUrl(item.event_logo.image_id, "screenshot_med")
            : require("@/assets/image-not-found.webp")
        }
        style={styles.backgroundImage}
        contentFit="cover"
        cachePolicy="memory-disk"
        allowDownscaling
      />

      <LinearGradient
        colors={[colors.scrimSoft, colors.scrimSolid]}
        style={styles.gradientOverlay}
      />

      <View style={styles.contentContainer}>
        {/* Status badge */}
        <View style={styles.topRow}>
          {status === "live" && (
            <LinearGradient
              colors={[colors.danger, colors.danger]}
              style={styles.liveBadge}
            >
              <View style={styles.liveDot} />
              <CustomText style={styles.liveText}>
                {t("home.gamingEvents.live")}
              </CustomText>
            </LinearGradient>
          )}
          {status === "upcoming" && (
            <View style={styles.upcomingBadge}>
              <CustomText style={styles.upcomingText}>
                {t("home.gamingEvents.upcoming")}
              </CustomText>
            </View>
          )}
        </View>

        <View style={styles.infoContainer}>
          <CustomText style={styles.eventTitle} numberOfLines={2}>
            {item.name}
          </CustomText>

          {/* Countdown timer - only shown for upcoming events with time remaining */}
          {timeUntil && (
            <View style={styles.dateTimeRow}>
              <View style={styles.dateContainer}>
                <CustomText style={styles.dateText}>
                  {formatEventDateShort(item.start_time, i18n.language)}
                </CustomText>
              </View>
              <View style={styles.countdownContainer}>
                <CustomText style={styles.countdownText}>
                  {formatCountdown(timeUntil, t)}
                </CustomText>
              </View>
            </View>
          )}
        </View>
      </View>

      {status === "live" && <View style={styles.liveGlow} />}
    </Pressable>
  );
});

EventCard.displayName = "EventCard";

// Skeleton placeholder items

type SkeletonItem = { id: number };
const SKELETON_DATA: SkeletonItem[] = Array.from({ length: 3 }, (_, i) => ({
  id: i,
}));

// GamingEvents

type GamingEventsProps = {
  refreshToken?: number | undefined;
};

function GamingEvents({ refreshToken = 0 }: GamingEventsProps): React.ReactElement | null {
  const { t } = useTranslation();

  const {
    data: events,
    isLoading,
    error,
    errorKind,
    isRefetching,
    refetch,
  } = useCachedData<GamingEvent[]>(STORAGE_KEY, fetchGamingEvents, []);

  // Pull-to-refresh: force past TTL on refreshToken change
  const isFirstToken = useRef(true);
  useEffect(() => {
    if (isFirstToken.current) {
      isFirstToken.current = false;
      return;
    }
    refetch(true);
  }, [refreshToken, refetch]);

  const eventsToShow: GamingEvent[] = events ?? [];
  const isActuallyLoading = isLoading && eventsToShow.length === 0;
  const hasError = !!error || (errorKind !== "none" && eventsToShow.length === 0);

  //  All hooks must be called before any early return (Rules of Hooks)
  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<GamingEvent>) => <EventCard item={item} />,
    [],
  );

  const renderSkeletonItem = useCallback(() => <SkeletonGamingevents />, []);

  const keyExtractorEvents = useCallback((item: GamingEvent) => String(item.id), []);

  const keyExtractorSkeleton = useCallback((item: SkeletonItem) => String(item.id), []);

  // Hide the entire section when data loaded successfully but array is empty
  if (!isLoading && !hasError && eventsToShow.length === 0) return null;

  return (
    <View style={staticStyles.container}>
      <View style={staticStyles.headerContainer}>
        <SectionTitle
          title={t("home.gamingEvents.header")}
          subtitle={t("home.gamingEvents.subtitle")}
          fontSize={24}
        />
      </View>

      {isActuallyLoading && (
        <FlashList
          renderScrollComponent={GestureScrollView}
          data={SKELETON_DATA}
          horizontal
          keyExtractor={keyExtractorSkeleton}
          renderItem={renderSkeletonItem}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={staticStyles.listContent}
        />
      )}

      {hasError && (
        <View style={staticStyles.errorWrapper}>
          <ErrorState
            message={
              errorKind === "offline" ? t("common.noInternet") : t("games.list.serverError")
            }
            onRetry={() => refetch(true)}
            retrying={isRefetching}
            showContactButton={errorKind !== "offline"}
          />
        </View>
      )}

      {!hasError && (
        <FlashList
          renderScrollComponent={GestureScrollView}
          data={eventsToShow}
          horizontal
          keyExtractor={keyExtractorEvents}
          renderItem={renderItem}
          showsHorizontalScrollIndicator={false}
          snapToInterval={CARD_ITEM_SIZE}
          decelerationRate="fast"
          contentContainerStyle={staticStyles.listContent}
          ListEmptyComponent={
            !isActuallyLoading ? (
              <View style={staticStyles.errorWrapper}>
                <ErrorState message={t("home.gamingEvents.noEvents")} />
              </View>
            ) : null
          }
        />
      )}
    </View>
  );
}

export default memo(GamingEvents);

// Styles

// List-level layout for the section as a whole â€” geometry only, so it needs
// no palette. Per-card colors live in EventCard's themed sheet.
const staticStyles = StyleSheet.create({
  container: { marginTop: 20 },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "space-between",
    margin: 18,
  },
  listContent: { padding: 10 },
  errorWrapper: { width: "100%", height: CARD_HEIGHT },
});
