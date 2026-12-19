import React, { memo, useState, useCallback, useMemo } from "react";
import CustomText from "@/src/components/CustomText";
import {
  View,
  Pressable,
  Switch,
  LayoutAnimation,
  ScrollView,
  ToastAndroid,
} from "react-native";
import AdSlot from "@/src/components/AdSlot";
import AppImage from "@/src/components/AppImage";
import { ChevronDown, ChevronUp, Newspaper } from "lucide-react-native";
import GamingEmptyState from "@/src/components/GamingEmptyState";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import auth from "@react-native-firebase/auth";
import { databases } from "@/src/lib/appwrite";
import { Query, ID } from "react-native-appwrite";
import Constants from "expo-constants";
import { openLink } from "@/src/lib/browser";
import { useNotificationPreferences } from "@/src/hooks/useNotificationPreferences";
import useCachedData from "@/src/hooks/useCachedData";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import { useBottomInset } from "@/src/hooks/useBottomInset";
import Loading from "@/src/Loading";
import ErrorState from "@/src/components/ErrorState";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

// Config

import type {
  AppExtra,
  GamesStackParamList,
  NewsArticle,
  NewsSectionProps,
} from "../types";

const { APPWRITE_DATABASE_ID } = (Constants.expoConfig?.extra ?? {}) as AppExtra;

const ARTICLES_COLLECTION_ID = "articles" as const;
const RSS_COLLECTION_ID = "news_sources" as const;

type Props = NativeStackScreenProps<GamesStackParamList, "GameNewsScreen">;

// Helpers

const safeId = (input: string): string => {
  if (!input) return "unknown";
  return String(input)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
};

//  NewsItem

import type { NewsItemProps } from "../types";
import { logger } from "@/src/lib/logger";

const NewsItem = memo<NewsItemProps>(({ item, lang }) => {
  const styles = useThemeStyles((c) => ({
    card: {
      backgroundColor: c.surface,
      padding: 15,
      marginBottom: 10,
      borderRadius: 8,
      elevation: 2,
      flexDirection: "row",
      flex: 1,
      alignItems: "center",
    },
    cardContent: {
      flexDirection: "row",
      flex: 1,
      alignItems: "center",
    },
    cover: {
      width: 100,
      height: 100,
      borderRadius: 8,
      marginLeft: 10,
      backgroundColor: c.skeletonBase,
    },
    title: {
      color: c.text,
      fontSize: 15,
      fontWeight: "bold",
      marginBottom: 5,
      textAlign: "left",
    },
    desc: {
      fontSize: 12,
      color: c.textSubtle,
      marginTop: 4,
      textAlign: "left",
    },
  }));
  let imageUrl: string | null = item.thumbnail ?? null;
  if (imageUrl?.startsWith("https://lh3.googleusercontent.com")) {
    imageUrl = null;
  }

  const handlePress = useCallback(() => {
    if (item.link) openLink(item.link);
  }, [item.link]);

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
      onPress={handlePress}
      android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
      accessibilityRole="button"
    >
      <View style={styles.cardContent}>
        <View style={{ flex: 1 }}>
          <CustomText style={styles.title} numberOfLines={2}>
            {item.title}
          </CustomText>
          <CustomText style={styles.desc} numberOfLines={3}>
            {item.description ?? item.body ?? ""}
          </CustomText>
          <CustomText style={styles.desc} numberOfLines={1}>
            {item.pubDate
              ? new Date(item.pubDate).toLocaleString(
                  lang === "ar"
                    ? "ar-EG"
                    : lang === "es"
                      ? "es-ES"
                      : lang === "fr"
                        ? "fr-FR"
                        : lang === "hi"
                          ? "hi-IN"
                          : lang === "pt-BR"
                            ? "pt-BR"
                            : lang === "pt-PT"
                              ? "pt-PT"
                              : "en-US",
                  {
                    dateStyle: "medium",
                    timeStyle: "short",
                  },
                )
              : ""}
          </CustomText>
        </View>
        {imageUrl && (
          <AppImage
            recyclingKey={imageUrl}
            source={{ uri: imageUrl }}
            style={styles.cover}
            contentFit="cover"
            transition={500}
            cachePolicy="memory-disk"
            allowDownscaling
          />
        )}
      </View>
    </Pressable>
  );
});
NewsItem.displayName = "NewsItem";

//  NewsSection

const NewsSection = memo<NewsSectionProps>(
  ({ gameName, title, sourceId, lang, defaultExpanded = true, rssUrl }) => {
    const colors = useThemeColors();
    const { t } = useTranslation();
    const styles = useThemeStyles((c) => ({
      sectionContainer: {
        marginVertical: 20,
      },
      categoryHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 16,
        backgroundColor: c.surface,
        borderRadius: 8,
      },
      categoryHeaderLeft: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
      },
      categoryTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: c.text,
        marginRight: 8,
      },
      chevronIcon: {
        marginRight: 8,
      },
      listContainer: {
        marginTop: 5,
      },
    }));

    const [expanded, setExpanded] = useState<boolean>(defaultExpanded);

    const { preferences, toggleSource, loadingPreferences } =
      useNotificationPreferences();

    const { categorySafe, nameSafe, topicName } = useMemo(() => {
      const cat = safeId(gameName);
      const name = safeId(sourceId || title);
      return { categorySafe: cat, nameSafe: name, topicName: `${cat}_${name}` };
    }, [gameName, sourceId, title]);

    const isEnabled = !!preferences[topicName];

    // Data fetch

    const fetchNews = useCallback(async (): Promise<NewsArticle[]> => {
      const response = await databases.listDocuments(
        APPWRITE_DATABASE_ID ?? "",
        ARTICLES_COLLECTION_ID,
        [
          Query.equal("category", categorySafe),
          Query.equal("language", lang),
          Query.orderDesc("pubDate"),
          Query.limit(40),
        ],
      );
      return response.documents as NewsArticle[];
    }, [categorySafe, lang]);

    const {
      data,
      isLoading: loading,
      error,
      errorKind,
      isRefetching: refetching,
      refetch,
    } = useCachedData<NewsArticle[]>(
      `game_news_${categorySafe}_${lang}`,
      fetchNews,
      [categorySafe, lang],
      600000, // 10 minutes cache TTL
    );

    const news = data ?? [];

    // Handlers

    const toggleExpand = useCallback((): void => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setExpanded((prev) => !prev);
    }, []);

    const handleToggleSwitch = useCallback(async (): Promise<void> => {
      const currentUser = auth().currentUser;
      if (!currentUser || currentUser.isAnonymous) {
        ToastAndroid.show(t("common.loginRequired"), ToastAndroid.LONG);
        return;
      }
      if (!isEnabled) {
        try {
          const existing = await databases.listDocuments(
            APPWRITE_DATABASE_ID ?? "",
            RSS_COLLECTION_ID,
            [Query.equal("category", categorySafe), Query.equal("language", lang)],
          );
          if (existing.total === 0 && rssUrl) {
            await databases.createDocument(
              APPWRITE_DATABASE_ID ?? "",
              RSS_COLLECTION_ID,
              ID.unique(),
              {
                rssUrl,
                category: categorySafe,
                name: title,
                language: lang,
                isActive: true,
              },
            );
          }
        } catch (error) {
          logger.error("[NewsSection] Error adding RSS source:", error);
          ToastAndroid.showWithGravity(
            "Could not enable notifications for this source. Please check your connection.",
            ToastAndroid.SHORT,
            ToastAndroid.BOTTOM,
          );
        }
      }
      toggleSource(categorySafe, nameSafe);
    }, [isEnabled, categorySafe, nameSafe, lang, rssUrl, title, toggleSource]);

    return (
      <View
        style={[
          styles.sectionContainer,
          lang === "ar" ? { direction: "rtl" } : { direction: "ltr" },
        ]}
      >
        <Pressable
          style={({ pressed }) => [styles.categoryHeader, pressed && { opacity: 0.7 }]}
          onPress={toggleExpand}
          android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
          accessibilityRole="button"
        >
          <View style={styles.categoryHeaderLeft}>
            {expanded ? (
              <ChevronUp size={20} color={colors.accentText}style={styles.chevronIcon} />
            ) : (
              <ChevronDown size={20} color={colors.accentText}style={styles.chevronIcon} />
            )}
            <CustomText style={styles.categoryTitle}>{title}</CustomText>
          </View>
          <Switch
            trackColor={{ false: colors.backgroundDeep, true: colors.accent }}
            thumbColor={isEnabled ? colors.onAccent : colors.textMuted}
            onValueChange={handleToggleSwitch}
            value={isEnabled}
            disabled={loadingPreferences}
          />
        </Pressable>

        {expanded && (
          <View style={styles.listContainer}>
            {loading ? (
              <Loading />
            ) : (error || errorKind !== "none") && news.length === 0 ? (
              <ErrorState
                message={
                  errorKind === "offline"
                    ? t("common.noInternet")
                    : t("games.list.gamesNews.loadError")
                }
                showContactButton={errorKind !== "offline"}
                onRetry={() => refetch(true)}
                retrying={refetching}
              />
            ) : news.length === 0 ? (
              <GamingEmptyState title={t("games.list.gamesNews.noNews")} icon={Newspaper} />
            ) : (
              // This screen already owns a bounded outer ScrollView. Rendering
              // the small result set directly avoids a nested FlashList/ScrollView
              // pair, which otherwise causes competing Android measurement and
              // fling behavior.
              <View style={styles.listContainer}>
                {news.map((item) => (
                  <NewsItem key={item.$id} item={item} lang={lang} />
                ))}
              </View>
            )}
          </View>
        )}
      </View>
    );
  },
);
NewsSection.displayName = "NewsSection";

// main

const GameNewsScreen: React.FC<Props> = memo(({ route }) => {
  const bottomInset = useBottomInset();
  const styles = useThemeStyles(
    (c) => ({
      screen: {
        flex: 1,
        backgroundColor: c.background,
      },
      sourceText: {
        color: c.textMuted,
        textAlign: "center",
        textDecorationLine: "underline",
      },
      ad: {
        marginBottom: 38,
      },
      scroll: {
        paddingHorizontal: 16,
        paddingBottom: bottomInset,
      },
    }),
    [bottomInset],
  );
  const currentGame = route.params?.gameName ?? "";
  const legacyApiUrl = route.params?.apiUrl ?? "";
  const sourceLink = route.params?.source ?? "";

  const { t } = useTranslation();

  const handleOpenSource = useCallback(() => {
    if (sourceLink) openLink(sourceLink);
  }, [sourceLink]);

  return (
    <SafeAreaView style={styles.screen} edges={["left", "right"]}>
      <ScrollView style={styles.scroll}>
        <NewsSection
          gameName={currentGame}
          title="English News"
          sourceId="english_news"
          lang="en"
          defaultExpanded
          rssUrl={legacyApiUrl}
        />

        {/* Wrapped because this slot only spaces below the banner. */}
        <View style={styles.ad}>
          <AdSlot marginVertical={0} />
        </View>

        {sourceLink && (
          <Pressable
            onPress={handleOpenSource}
            style={({ pressed }) => [{ marginBottom: 10 }, pressed && { opacity: 0.7 }]}
            android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: true, radius: 24 }}
            accessibilityRole="button"
          >
            <CustomText style={styles.sourceText}>
              {t("games.list.gamesNews.source")}
            </CustomText>
          </Pressable>
        )}

        <NewsSection
          gameName={currentGame}
          title="الأخبار العربية"
          sourceId="arabic_news"
          lang="ar"
          defaultExpanded
          rssUrl={legacyApiUrl}
        />
      </ScrollView>
    </SafeAreaView>
  );
});
GameNewsScreen.displayName = "GameNewsScreen";

export default GameNewsScreen;
