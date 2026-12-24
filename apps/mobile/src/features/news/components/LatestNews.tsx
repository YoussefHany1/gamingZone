import { useCallback, useMemo, useState, useEffect, useRef, Fragment, memo } from "react";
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
import SkeletonNewsItem from "../skeleton/SkeletonNewsItem";
import ErrorState from "@/src/components/ErrorState";
import { articlePlatformsOf } from "../lib/articlePlatforms";
import { useTranslation } from "react-i18next";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import { useBottomInset } from "@/src/hooks/useBottomInset";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { Article, LatestNewsProps, RssFeedSource, RootParamList } from "../types";
import { useScrollDirection } from "@/src/hooks/useScrollDirection";

import { getMaxPageButtons, getPaginationMetrics, ListHeader, NewsItem } from "./LatestNewsParts";
import type { PaginationMetrics } from "./LatestNewsParts";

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
