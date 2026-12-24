import { memo, useCallback, useMemo, useRef, Fragment } from "react";
import { View, Pressable, ToastAndroid } from "react-native";
import AppImage from "@/src/components/AppImage";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { intervalToDuration } from "date-fns";
import NetInfo from "@react-native-community/netinfo";
import { NativeAdComponent } from "@/src/components/NativeAd";
import CustomText from "@/src/components/CustomText";
import DropdownPicker from "./DropdownPicker";
import SkeletonNewsItem from "../skeleton/SkeletonNewsItem";
import PlatformFilterChips from "./PlatformFilterChips";
import { badgePlatformsOf } from "../lib/articlePlatforms";
import type { NewsPlatformFilter } from "../lib/articlePlatforms";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import { getArticleSummary } from "@gaming-zone/utils";
import type { Article, NewsItemProps, RssFeedSource } from "../types";

export interface PaginationMetrics {
  navButtonSize: number;
  pageButtonSize: number;
  gap: number;
  paddingHorizontal: number;
  fontSize: number;
  iconSize: number;
  ellipsisSize: number;
  navHitSlop: { top: number; bottom: number; left: number; right: number };
  pageHitSlop: { top: number; bottom: number; left: number; right: number };
}

const MIN_TOUCH_TARGET = 48;

export function makeHitSlop(size: number) {
  const pad = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - size) / 2));
  return { top: pad, bottom: pad, left: pad, right: pad };
}

/**
 * Computes responsive pagination control dimensions from the current window
 * width so touch targets stay >= 48dp via hitSlop while fitting narrow phones.
 */
export function getPaginationMetrics(windowWidth: number): PaginationMetrics {
  const isCompact = windowWidth < 380;
  const isWide = windowWidth >= 600;

  const navButtonSize = isCompact ? 36 : isWide ? 44 : 40;
  const pageButtonSize = isCompact ? 32 : isWide ? 40 : 36;
  const gap = isCompact ? 4 : isWide ? 8 : 6;
  const paddingHorizontal = isCompact ? 8 : isWide ? 24 : 12;
  const fontSize = isCompact ? 13 : isWide ? 15 : 14;
  const iconSize = isCompact ? 16 : isWide ? 20 : 18;
  const ellipsisSize = isCompact ? 14 : 16;

  return {
    navButtonSize,
    pageButtonSize,
    gap,
    paddingHorizontal,
    fontSize,
    iconSize,
    ellipsisSize,
    navHitSlop: makeHitSlop(navButtonSize),
    pageHitSlop: makeHitSlop(pageButtonSize),
  };
}

/**
 * Picks the largest odd page-window size (1, 3, 5, or 7) that fits within
 * `windowWidth` in the worst-case layout (prev + 1 + ... + window + ... + last + next).
 */
export function getMaxPageButtons(
  metrics: PaginationMetrics,
  windowWidth: number,
  totalPages: number,
): number {
  const maxDigits = Math.max(2, String(Math.max(1, totalPages)).length);
  const estimatedPageBtnW = Math.max(
    metrics.pageButtonSize,
    maxDigits * (metrics.fontSize * 0.65) + 12,
  );
  const ellipsisW = metrics.ellipsisSize + 4;
  const fixedOverhead =
    metrics.navButtonSize * 2 + metrics.pageButtonSize + estimatedPageBtnW + ellipsisW * 2;
  const availableWidth = Math.max(0, windowWidth - metrics.paddingHorizontal * 2);
  const rawMax = Math.floor(
    (availableWidth - fixedOverhead - metrics.gap * 5) / (estimatedPageBtnW + metrics.gap),
  );

  if (rawMax >= 7) return 7;
  if (rawMax >= 5) return 5;
  if (rawMax >= 3) return 3;
  return 1;
}

export const NewsItem = memo(function NewsItem({
  item,
  index,
  language,
  onPress,
  t,
  adInterval = 8,
  showAds = false,
}: NewsItemProps) {
  const shouldShowAd = showAds && (index + 1) % adInterval === 0;

  const styles = useThemeStyles((c) => ({
    container: {},
    NewsContainer: {
      alignItems: "center",
      alignSelf: "center",
      flexDirection: "row",
      borderRadius: 16,
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    textContainer: {
      width: "65%",
    },
    headline: {
      fontSize: 14,
      fontWeight: "bold",
      lineHeight: 18,
      marginBottom: 8,
      color: c.text,
    },
    par: {
      fontSize: 12,
      color: c.textMuted,
      lineHeight: 18,
    },
    thumbnail: {
      width: 135,
      height: 100,
      borderRadius: 16,
      backgroundColor: c.accent,
    },
    // Overlays the article image, so its text tracks the scrim.
    website: {
      position: "absolute",
      bottom: 5,
      left: 15,
      fontSize: 10,
      marginTop: 8,
      color: c.onAccent,
      backgroundColor: c.overlay,
      paddingHorizontal: 7,
      borderRadius: 6,
    },
    timeAgoText: {
      fontSize: 12,
      color: c.accentText,
      marginTop: 5,
      marginRight: 12,
    },
  }));

  const timeAgo = useMemo(() => {
    const dateString = item?.pubDate;
    if (!dateString) return "";
    const startDate = new Date(dateString);
    if (isNaN(startDate.getTime())) return "";
    const duration = intervalToDuration({ start: startDate, end: new Date() });
    const { years, months, days, hours, minutes } = duration;
    if (years && years > 0) return `${years} ${t("news.duration.years")}`;
    if (months && months > 0) return `${months} ${t("news.duration.months")}`;
    if (days && days > 0) return `${days} ${t("news.duration.days")}`;
    if (hours && hours > 0)
      return minutes && minutes > 0
        ? `${hours}${t("news.duration.hours")} ${minutes}${t("news.duration.minutes")}`
        : `${hours}${t("news.duration.hours")}`;
    return `${minutes}${t("news.duration.minutes")}`;
  }, [item?.pubDate, t]);

  const itemRef = useRef(item);
  itemRef.current = item;
  const handlePress = useCallback(() => onPress(itemRef.current), [onPress]);

  // Prefer the AI summary for the active locale; fall back to the raw
  // description while a summary hasn't been generated yet.
  const summary = getArticleSummary(item, language ?? "en") || item.description || "";

  // General/all-platform articles yield [] here, so they stay badge-free.
  const platforms = badgePlatformsOf(item);

  return (
    <View
      style={[
        styles.container,
        language === "ar" ? { direction: "rtl" } : { direction: "ltr" },
      ]}
    >
      <Pressable
        style={({ pressed }) => [
          styles.NewsContainer,
          pressed && { opacity: 0.85 },
        ]}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={item?.title ?? ""}
        android_ripple={{ color: "rgba(128,128,128,0.2)", borderless: false }}
      >
        <View style={styles.textContainer}>
          <CustomText
            numberOfLines={3}
            style={[
              styles.headline,
              language === "ar" ? { marginLeft: 8 } : { marginRight: 8 },
            ]}
          >
            {item?.title ? item.title.substring(0, 100) : ""}
          </CustomText>
          {summary ? (
            <CustomText numberOfLines={3} style={styles.par}>
              {summary}
            </CustomText>
          ) : null}
          <CustomText style={styles.timeAgoText}>{timeAgo}</CustomText>
        </View>
        <View>
          <AppImage
            style={styles.thumbnail}
            recyclingKey={String(item?.id ?? item?.thumbnail)}
            source={
              item?.thumbnail
                ? {
                    uri: item.thumbnail,
                    headers: {
                      Referer: "https://www.saudigamer.com/",
                      "User-Agent": "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36",
                    },
                  }
                : require("@/assets/image-not-found.webp")
            }
            contentFit="cover"
            cachePolicy="memory-disk"
            allowDownscaling={true}
            transition={200}
          />
          <CustomText style={styles.website}>{item.siteName}</CustomText>
        </View>
      </Pressable>
      {shouldShowAd && <NativeAdComponent variant="news" language={language ?? "en"} />}
    </View>
  );
});

// ─── ListHeader (stable memo component — avoids 6-dep useCallback) ───────────
export const ListHeader = memo(function ListHeader({
  category,
  t,
  showDropdown,
  selectedItem,
  websitesList,
  onChangeFeed,
  showHeaderTitle,
  showPlatformFilter,
  platform,
  onPlatformChange,
}: {
  category?: string | undefined;
  t: (key: string, opts?: object) => string;
  showDropdown?: boolean | undefined;
  selectedItem?: RssFeedSource | null | undefined;
  websitesList: RssFeedSource[];
  onChangeFeed?: ((item: RssFeedSource) => void) | undefined;
  showHeaderTitle?: boolean | undefined;
  showPlatformFilter?: boolean | undefined;
  platform?: NewsPlatformFilter | undefined;
  onPlatformChange?: ((value: NewsPlatformFilter) => void) | undefined;
}) {
  const safeCategory = category ? String(category).toLowerCase() : "";
  const translatedCategory = safeCategory ? t(`news.tabs.${safeCategory}`) : "";
  const headerTitle = translatedCategory
    ? t("news.latestHeader", { category: translatedCategory })
    : "";

  const styles = useThemeStyles((c) => ({
    header: {
      textAlign: "center",
      alignSelf: "center",
      fontSize: 24,
      fontWeight: "bold",
      backgroundColor: c.accent,
      paddingHorizontal: 60,
      paddingVertical: 10,
      marginTop: 15,
      borderRadius: 16,
      color: c.onAccent,
    },
  }));

  return (
    <>
      {showHeaderTitle && headerTitle ? (
        <CustomText style={styles.header}>{headerTitle}</CustomText>
      ) : null}
      {showDropdown !== false && (
        <DropdownPicker
          category={category ?? ""}
          value={selectedItem ?? null}
          websites={websitesList}
          onChange={(item) => onChangeFeed?.(item)}
        />
      )}
      {showPlatformFilter && onPlatformChange && (
        <PlatformFilterChips value={platform ?? "all"} onChange={onPlatformChange} />
      )}
    </>
  );
});
ListHeader.displayName = "ListHeader";

