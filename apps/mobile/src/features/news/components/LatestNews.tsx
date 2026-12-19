import { useCallback, memo, useMemo, Fragment, useState, useEffect, useRef } from "react";
import CustomText from "@/src/components/CustomText";
import {
  View,
  Pressable,
  RefreshControl,
  ToastAndroid,
  useWindowDimensions,
} from "react-native";
import { runAfterInteractions } from "@/src/utils/runAfterInteractions";
import type { ListRenderItemInfo, FlashListRef } from "@shopify/flash-list";
import { FlashList } from "@shopify/flash-list";
import AppImage from "@/src/components/AppImage";
import { NativeAdComponent } from "@/src/components/NativeAd";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import NetInfo from "@react-native-community/netinfo";
import useFeed from "../hooks/useFeed";
import { intervalToDuration } from "date-fns";
import DropdownPicker from "./DropdownPicker";
import SkeletonNewsItem from "../skeleton/SkeletonNewsItem";
import ErrorState from "@/src/components/ErrorState";
import PlatformFilterChips from "./PlatformFilterChips";
import { articlePlatformsOf, badgePlatformsOf } from "../lib/articlePlatforms";
import type { NewsPlatformFilter } from "../lib/articlePlatforms";
import { useTranslation } from "react-i18next";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import { useBottomInset } from "@/src/hooks/useBottomInset";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { getArticleSummary } from "@gaming-zone/utils";
import type {
  Article,
  NewsItemProps,
  LatestNewsProps,
  RssFeedSource,
  RootParamList,
} from "../types";
import { useScrollDirection } from "@/src/hooks/useScrollDirection";

interface PaginationMetrics {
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

function makeHitSlop(size: number) {
  const pad = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - size) / 2));
  return { top: pad, bottom: pad, left: pad, right: pad };
}

/**
 * Computes responsive pagination control dimensions from the current window
 * width so touch targets stay >= 48dp via hitSlop while fitting narrow phones.
 */
function getPaginationMetrics(windowWidth: number): PaginationMetrics {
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
function getMaxPageButtons(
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

const NewsItem = memo(function NewsItem({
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
const ListHeader = memo(function ListHeader({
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

// Main component
function LatestNews({
  limit,
  language,
  category,
  website,
  selectedItem,
  onChangeFeed,
  showDropdown,
  showHeaderTitle,
  websitesList,
  showFooter = true,
  scrollEnabled = true,
  enablePagination = false,
  itemsPerPage = 10,
  adInterval = 8,
  mockData,
  platform,
  userPlatform,
  showPlatformFilter,
  onPlatformChange,
  onResetPlatform,
  feedReady = true,
  languageFilter,
}: LatestNewsProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootParamList>>();
  const { t } = useTranslation();
  const listRef = useRef<FlashListRef<Article>>(null);
  const { onScroll } = useScrollDirection();
  const colors = useThemeColors();
  const bottomInset = useBottomInset();
  const { width: windowWidth } = useWindowDimensions();
  const paginationMetrics = useMemo(
    () => getPaginationMetrics(windowWidth),
    [windowWidth],
  );

  const styles = useThemeStyles(
    (c) => ({
    container: {},
    ad: {
      alignItems: "center",
      width: "100%",
      marginVertical: 55,
    },
    adText: {
      color: c.text,
      marginBottom: 10,
    },
    nativeAd: {
      marginVertical: 24,
    },
    emptyContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    noDataText: {
      color: c.text,
      textAlign: "center",
      borderRadius: 8,
      marginBottom: 20,
    },
    errorContainer: {
      padding: 20,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 20,
    },
    errorText: {
      color: c.text,
      textAlign: "center",
      marginBottom: 15,
      fontSize: 16,
    },
    contactButton: {
      backgroundColor: c.accent,
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 8,
    },
    contactButtonText: {
      color: c.onAccent,
      fontWeight: "bold",
      fontSize: 14,
    },
    filteredEmpty: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingBottom: 40,
    },
    showAllButton: {
      backgroundColor: c.accent,
      paddingHorizontal: 20,
      paddingVertical: 10,
      minHeight: 48,
      justifyContent: "center",
      borderRadius: 8,
    },
    showAllText: {
      color: c.onAccent,
      fontWeight: "bold",
      fontSize: 14,
    },
    footerContainer: {
      paddingVertical: 20,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 10,
    },
    footerText: {
      color: c.textMuted,
      fontSize: 14,
      fontStyle: "italic",
    },
    paginationContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      alignItems: "center",
      paddingVertical: 20,
      paddingHorizontal: paginationMetrics.paddingHorizontal,
      gap: paginationMetrics.gap,
      marginTop: 10,
      marginBottom: 20,
    },
    pageButton: {
      width: paginationMetrics.navButtonSize,
      height: paginationMetrics.navButtonSize,
      borderRadius: paginationMetrics.navButtonSize / 2,
      backgroundColor: c.surface,
      justifyContent: "center",
      alignItems: "center",
    },
    disabledPageButton: {
      opacity: 0.3,
    },
    pageNumberButton: {
      minWidth: paginationMetrics.pageButtonSize,
      height: paginationMetrics.pageButtonSize,
      borderRadius: paginationMetrics.pageButtonSize / 2,
      paddingHorizontal: 6,
      backgroundColor: "transparent",
      justifyContent: "center",
      alignItems: "center",
    },
    activePageNumberButton: {
      backgroundColor: c.accent,
    },
    pageNumberText: {
      color: c.textMuted,
      fontSize: paginationMetrics.fontSize,
      fontWeight: "600",
    },
    activePageNumberText: {
      color: c.onAccent,
      fontWeight: "bold",
    },
    ellipsis: {
      color: c.textMuted,
      fontSize: paginationMetrics.ellipsisSize,
      paddingHorizontal: 2,
    },
  }),
    [paginationMetrics],
  );

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [showAds, setShowAds] = useState<boolean>(false);

  useEffect(() => {
    const task = runAfterInteractions(() => setShowAds(true));
    return () => task.cancel();
  }, []);

  // Reset page when category, website, language, or platform changes
  useEffect(() => {
    setCurrentPage(1);
  }, [category, website, language, platform, userPlatform, languageFilter]);

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
    if (listRef.current) {
      listRef.current.scrollToOffset({ offset: 0, animated: true });
    }
  }, []);

  const feedCategory = category !== undefined ? category : undefined;
  const feedWebsite =
    website !== undefined && website !== null && website !== "" ? website : undefined;

  const {
    articles: feedArticles,
    total: feedTotal,
    loading: feedLoading,
    error,
    errorKind,
    isRefetching,
    refetch,
  } = useFeed(
    feedCategory,
    feedWebsite,
    currentPage,
    // Client-side relevance mode (home tabs) over-fetches so the display
    // slice still fills after filtering; the fetch itself stays unfiltered.
    userPlatform ? Math.max(itemsPerPage * 6, 40) : itemsPerPage,
    language,
    // Mock-only previews (Appearance screen) must not touch the cache or NetInfo;
    // the feed also waits for the profile platform so it never fetches twice.
    !mockData && feedReady,
    userPlatform ? undefined : platform,
    // `all` = no language query; `undefined` = derive from `language`.
    languageFilter,
  );

  const articles = mockData ? mockData : feedArticles;
  const total = mockData ? mockData.length : feedTotal;
  const loading = mockData ? false : feedLoading;

  // Reset page if total items drop below current page range (only once loaded;
  // while switching to an uncached page, `total` temporarily falls back to 0).
  useEffect(() => {
    if (
      !loading &&
      !error &&
      currentPage > 1 &&
      (currentPage - 1) * itemsPerPage >= (total || 0)
    ) {
      setCurrentPage(1);
    }
  }, [loading, error, total, itemsPerPage, currentPage]);

  const listData: Article[] = useMemo(() => {
    // Force client-side sort to guarantee descending order (newest first)
    // in case of cache issues or server-side ordering anomalies in production.
    const sorted = [...(articles as Article[])].sort((a, b) => {
      const timeA = a.pubDate ? new Date(a.pubDate).getTime() : 0;
      const timeB = b.pubDate ? new Date(b.pubDate).getTime() : 0;
      // Valid dates sort descending; invalid dates fallback to 0
      return (isNaN(timeB) ? 0 : timeB) - (isNaN(timeA) ? 0 : timeA);
    });

    // Client-side platform relevance (home tabs): keep articles with no
    // platform tags at all, plus articles tagged with the user's platform.
    // General articles tag every platform, so they always match.
    const relevant =
      userPlatform === undefined
        ? sorted
        : sorted.filter((item) => {
            const tags = articlePlatformsOf(item);
            return tags.length === 0 || tags.includes(userPlatform);
          });

    const sliced =
      typeof limit === "number" && !enablePagination
        ? relevant.slice(0, limit)
        : relevant;

    // Feed pages can overlap across fetches — dedupe by $id so the list keys
    // stay unique and stable (FlashList recycles by key; duplicated keys cause
    // visual glitches and lost scroll position).
    const seen = new Set<string>();
    return sliced.filter((item) => {
      const key = item.$id;
      if (key == null || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [articles, limit, enablePagination, userPlatform]);

  // Navigate to the article detail screen
  const handlePressArticle = useCallback(
    (item: Article): void => {
      const { id, ...rest } = item;
      const articleId = id != null ? String(id) : rest.$id;
      navigation.navigate("NewsDetails", {
        article: {
          ...rest,
          id: articleId,
        },
      });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<Article>) => (
      <NewsItem
        item={item}
        index={index}
        // In "All languages" mode each row follows its own article language so
        // Arabic content renders RTL and uses the Arabic summary.
        language={languageFilter === "all" ? (item.language ?? language) : language}
        onPress={handlePressArticle}
        t={t as (key: string, opts?: object) => string}
        adInterval={adInterval}
        showAds={showAds}
      />
    ),
    [language, languageFilter, handlePressArticle, t, adInterval, showAds],
  );

  // Module-stable identity — `$id` is the dedupe key used by `listData`.
  const keyExtractor = useCallback((item: Article) => item.$id, []);

  const headerComponent = (
    <ListHeader
      category={category}
      t={t as (key: string, opts?: object) => string}
      showDropdown={showDropdown}
      selectedItem={selectedItem}
      websitesList={websitesList ?? []}
      onChangeFeed={onChangeFeed}
      showHeaderTitle={showHeaderTitle}
      showPlatformFilter={showPlatformFilter}
      platform={platform ?? "all"}
      onPlatformChange={onPlatformChange}
    />
  );

  // Stable ref for listData.length — avoids adding it to renderFooter's deps
  // array, which would recreate the footer callback on every list insertion.
  const listDataLengthRef = useRef(listData.length);
  listDataLengthRef.current = listData.length;

  const renderFooter = useCallback(() => {
    if (loading) return null;

    if (enablePagination) {
      const totalPages = Math.ceil((total || 0) / itemsPerPage);
      if (totalPages <= 1) return null;

      const pageNumbers: number[] = [];
      const maxButtons = getMaxPageButtons(paginationMetrics, windowWidth, totalPages);
      let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2));
      const endPage = Math.min(totalPages, startPage + maxButtons - 1);

      if (endPage - startPage + 1 < maxButtons) {
        startPage = Math.max(1, endPage - maxButtons + 1);
      }

      for (let i = startPage; i <= endPage; i++) {
        pageNumbers.push(i);
      }

      const isRtl = language === "ar";

      return (
        <View style={styles.paginationContainer}>
          <Pressable
            disabled={currentPage === 1}
            style={[styles.pageButton, currentPage === 1 && styles.disabledPageButton]}
            onPress={() => handlePageChange(currentPage - 1)}
            hitSlop={paginationMetrics.navHitSlop}
            accessibilityRole="button"
            accessibilityLabel={t("common.previous")}
          >
            {isRtl ? (
              <ChevronRight size={paginationMetrics.iconSize} color={colors.text} />
            ) : (
              <ChevronLeft size={paginationMetrics.iconSize} color={colors.text} />
            )}
          </Pressable>

          {startPage > 1 && (
            <>
              <Pressable
                style={[
                  styles.pageNumberButton,
                  currentPage === 1 && styles.activePageNumberButton,
                ]}
                onPress={() => handlePageChange(1)}
                hitSlop={paginationMetrics.pageHitSlop}
                accessibilityRole="button"
              >
                <CustomText
                  numberOfLines={1}
                  style={[
                    styles.pageNumberText,
                    currentPage === 1 && styles.activePageNumberText,
                  ]}
                >
                  1
                </CustomText>
              </Pressable>
              {startPage > 2 && <CustomText style={styles.ellipsis}>...</CustomText>}
            </>
          )}

          {pageNumbers.map((page) => (
            <Pressable
              key={page}
              style={[
                styles.pageNumberButton,
                currentPage === page && styles.activePageNumberButton,
              ]}
              onPress={() => handlePageChange(page)}
              hitSlop={paginationMetrics.pageHitSlop}
              accessibilityRole="button"
            >
              <CustomText
                numberOfLines={1}
                style={[
                  styles.pageNumberText,
                  currentPage === page && styles.activePageNumberText,
                ]}
              >
                {page}
              </CustomText>
            </Pressable>
          ))}

          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && (
                <CustomText style={styles.ellipsis}>...</CustomText>
              )}
              <Pressable
                style={[
                  styles.pageNumberButton,
                  currentPage === totalPages && styles.activePageNumberButton,
                ]}
                onPress={() => handlePageChange(totalPages)}
                hitSlop={paginationMetrics.pageHitSlop}
                accessibilityRole="button"
              >
                <CustomText
                  numberOfLines={1}
                  style={[
                    styles.pageNumberText,
                    currentPage === totalPages && styles.activePageNumberText,
                  ]}
                >
                  {totalPages}
                </CustomText>
              </Pressable>
            </>
          )}

          <Pressable
            disabled={currentPage === totalPages}
            style={[
              styles.pageButton,
              currentPage === totalPages && styles.disabledPageButton,
            ]}
            onPress={() => handlePageChange(currentPage + 1)}
            hitSlop={paginationMetrics.navHitSlop}
            accessibilityRole="button"
            accessibilityLabel={t("common.next")}
          >
            {isRtl ? (
              <ChevronLeft size={paginationMetrics.iconSize} color={colors.text} />
            ) : (
              <ChevronRight size={paginationMetrics.iconSize} color={colors.text} />
            )}
          </Pressable>
        </View>
      );
    }

    if (!showFooter || listDataLengthRef.current === 0) return null;
    return (
      <View style={styles.footerContainer}>
        <CustomText style={styles.footerText}>
          {t("news.endOfList") || "End of articles"}
        </CustomText>
      </View>
    );
  }, [
    loading,
    enablePagination,
    total,
    itemsPerPage,
    currentPage,
    language,
    showFooter,
    t,
    handlePageChange,
    styles,
    colors.text,
    paginationMetrics,
    windowWidth,
  ]);

  const onRefresh = useCallback(async (): Promise<void> => {
    const state = await NetInfo.fetch();
    if (!state.isConnected) {
      ToastAndroid.show(
        t("common.noInternet") || "No Internet Connection. Showing cached data.",
        ToastAndroid.LONG,
      );
      return;
    }
    refetch(true);
  }, [refetch, t]);

  const renderEmptyComponent = useCallback(
    () =>
      platform && onResetPlatform ? (
        <View style={styles.filteredEmpty}>
          <ErrorState
            message={t("news.emptyPlatform.title")}
            subMessage={t("news.emptyPlatform.subtitle")}
            // Only the platform reset belongs here — support is one tap away
            // in settings and would compete with the actual way out.
            showContactButton={false}
          />
          <Pressable style={styles.showAllButton} onPress={onResetPlatform}>
            <CustomText style={styles.showAllText}>
              {t("news.emptyPlatform.showAll")}
            </CustomText>
          </Pressable>
        </View>
      ) : (
        <ErrorState message={t("news.noArticles")} />
      ),
    [t, platform, onResetPlatform, styles],
  );

  if (loading && articles.length === 0) {
    return (
      <View style={styles.container}>
        {headerComponent}
        <View style={{ marginTop: 10 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonNewsItem key={i} language={language} />
          ))}
        </View>
      </View>
    );
  }

  if ((error || errorKind !== "none") && articles.length === 0) {
    return (
      <View style={styles.container}>
        {/* Keep the source + platform selectors visible: a failing filtered
            query must not trap the user without a way back to "All". */}
        {headerComponent}
        <ErrorState
          message={
            errorKind === "offline" ? t("common.noInternet") : t("news.fetchError")
          }
          onRetry={() => refetch(true)}
          retrying={isRefetching}
          showContactButton={errorKind !== "offline"}
        />
      </View>
    );
  }

  if (scrollEnabled === false) {
    return (
      <View style={styles.container}>
        {headerComponent}
        {listData.length === 0 ? (
          renderEmptyComponent()
        ) : (
          <View>
            {listData.map((item, index) => (
              <Fragment key={item.$id}>{renderItem({ item, index, target: "Cell" })}</Fragment>
            ))}
          </View>
        )}
        {renderFooter()}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlashList
        ref={listRef}
        data={listData}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={headerComponent}
        ListFooterComponent={renderFooter}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        }
        contentContainerStyle={
          listData.length === 0
            ? { flexGrow: 1, paddingBottom: bottomInset }
            : { paddingBottom: bottomInset }
        }
        ListEmptyComponent={renderEmptyComponent}
      />
    </View>
  );
}

export default memo(LatestNews);
