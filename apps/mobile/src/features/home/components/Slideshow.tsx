import React, { useCallback, memo, useState, useRef, useEffect } from "react";
import CustomText from "@/src/components/CustomText";
import {
  StyleSheet,
  View,
  Modal,
  Pressable,
  Dimensions,
  AppState,
} from "react-native";
import AppImage from "@/src/components/AppImage";
import PagerView from "react-native-pager-view";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { CirclePlay } from "lucide-react-native";
import { BannerAd, BannerAdSize } from "@/src/components/AdBanner";
import { useAdsEnabled } from "@/src/hooks/useAdsEnabled";
import SkeletonSlideshow from "../skeleton/SkeletonSlideshow";
import ErrorState from "@/src/components/ErrorState";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useIsFocused } from "@react-navigation/native";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import { adUnitId } from "@/src/constants/config";
import useCachedData from "@/src/hooks/useCachedData";
import type { Game } from "@/src/types/sharedTypes";
import { igdbImageUrl } from "@gaming-zone/utils";
import YoutubePlayer from "react-native-youtube-iframe";
import { fetchLatestTrailers } from "@/src/services/api/igdbApi";

const STORAGE_KEY = "GAMES_CACHE_LATEST_TRAILERS";
const SLIDESHOW_HEIGHT = 300;
const AUTOPLAY_INTERVAL_MS = 5000;
const { width: SCREEN_WIDTH } = Dimensions.get("window");

function getTrailerVideoId(item: Game): string | undefined {
  const video =
    item.videos?.find((v) => v.name?.toLowerCase().includes("trailer")) ??
    item.videos?.[0];
  return video?.video_id;
}

function getImageSource(item: Game): string | ReturnType<typeof require> {
  if (item.screenshots?.[0]?.image_id) {
    return igdbImageUrl(item.screenshots[0].image_id, "720p");
  }
  if (item.cover?.image_id) {
    return igdbImageUrl(item.cover.image_id, "cover_big");
  }
  return require("@/assets/image-not-found.webp");
}

function getPlaceholderSource(item: Game): { uri: string } | undefined {
  if (item.screenshots?.[0]?.image_id) {
    return { uri: igdbImageUrl(item.screenshots[0].image_id, "thumb") };
  }
  if (item.cover?.image_id) {
    return { uri: igdbImageUrl(item.cover.image_id, "cover_small") };
  }
  return undefined;
}

// Slide

interface SlideProps {
  item: Game;
  onPress: (item: Game) => void;
}

const Slide = memo<SlideProps>(({ item, onPress }) => {
  const { t } = useTranslation();
  const handlePress = useCallback(() => onPress(item), [onPress, item]);

  const coverUrl = item.cover?.image_id
    ? igdbImageUrl(item.cover.image_id, "cover_big")
    : null;

  // The slide sits over cover art, so its text follows the scrim gradient.
  const colors = useThemeColors();
  const styles = useThemeStyles((c) => ({
    slide: {
      position: "relative",
      width: SCREEN_WIDTH,
    },
    thumbnail: {
      height: SLIDESHOW_HEIGHT,
      width: "100%",
    },
    gradient: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: "120%",
    },
    headline: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    coverImage: {
      width: 75,
      height: 110,
      borderRadius: 8,
      borderWidth: 1.5,
      borderColor: "rgba(255, 255, 255, 0.3)",
      backgroundColor: "rgba(255, 255, 255, 0.05)",
    },
    textContainer: {
      flex: 1,
      justifyContent: "center",
    },
    title: {
      fontSize: 20,
      fontWeight: "bold",
      color: c.text,
    },
    playRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 4,
    },
    playIcon: {
      marginRight: 6,
    },
    subtitle: {
      color: c.textMuted,
      fontWeight: "200",
      fontSize: 14,
    },
  }));

  const heroPlaceholder = getPlaceholderSource(item);

  return (
    <Pressable
      style={({ pressed }) => [styles.slide, pressed && { opacity: 0.8 }]}
      onPress={handlePress}
      android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
      accessibilityRole="button"
    >
      <AppImage
        style={styles.thumbnail}
        recyclingKey={String(item.id)}
        source={getImageSource(item)}
        {...(heroPlaceholder ? { placeholder: heroPlaceholder } : {})}
        contentFit="cover"
        transition={300}
        cachePolicy="memory-disk"
        allowDownscaling
      />
      <LinearGradient
        colors={["transparent", colors.background]}
        style={styles.gradient}
      />
      <View style={styles.headline}>
        {coverUrl && item.cover?.image_id && (
          <AppImage
            source={{ uri: coverUrl }}
            placeholder={{ uri: igdbImageUrl(item.cover.image_id, "thumb") }}
            style={styles.coverImage}
            contentFit="cover"
            cachePolicy="memory-disk"
            allowDownscaling
          />
        )}
        <View style={styles.textContainer}>
          <CustomText style={styles.title} numberOfLines={2}>
            {item.name}
          </CustomText>
      <View style={styles.playRow}>
        <CirclePlay size={18} color={colors.accentText} style={styles.playIcon} />
        <CustomText style={styles.subtitle} numberOfLines={1}>
          {t("home.slideshow.subtitle")}
        </CustomText>
      </View>
        </View>
      </View>
    </Pressable>
  );
});
Slide.displayName = "Slide";

// Pagination dots

interface PaginationProps {
  count: number;
  activeIndex: number;
}

const Pagination = memo<PaginationProps>(({ count, activeIndex }) => {
  const styles = useThemeStyles((c) => ({
    paginationContainer: {
      position: "absolute",
      bottom: 8,
      left: 0,
      right: 0,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 6,
    },
    dot: {
      borderRadius: 4,
      height: 6,
      backgroundColor: c.accent,
    },
    dotActive: {
      width: 18,
      backgroundColor: c.text,
    },
    dotInactive: {
      width: 6,
      backgroundColor: c.textMuted,
    },
  }));

  return (
    <View style={styles.paginationContainer}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[styles.dot, i === activeIndex ? styles.dotActive : styles.dotInactive]}
        />
      ))}
    </View>
  );
});
Pagination.displayName = "Pagination";

// Slideshow

type SlideshowProps = {
  /**
   * Bumped by HomeScreen on pull-to-refresh, which drives `refetch(true)`.
   * The section does NOT remount on refresh — remounting would re-run
   * useCachedData's mount effect with forceRefresh=false, falling back to
   * the cached (stale) payload instead of hitting the network.
   */
  refreshToken?: number | undefined;
};

function Slideshow({ refreshToken = 0 }: SlideshowProps): React.ReactElement {
  const { t } = useTranslation();
  const adsEnabled = useAdsEnabled();
  const isFocused = useIsFocused();
  const [isAppActive, setIsAppActive] = useState(AppState.currentState === "active");
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const pagerRef = useRef<PagerView>(null);
  const activeIndexRef = useRef(0);

  const styles = useThemeStyles((c) => ({
    swiperContainer: {
      height: SLIDESHOW_HEIGHT,
      backgroundColor: c.accent,
      position: "relative",
    },
    pager: {
      flex: 1,
    },
    errorWrapper: {
      minHeight: 220,
      justifyContent: "center",
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      alignItems: "center",
    },
    modalContent: {
      width: "100%",
      alignItems: "center",
    },
    videoContainer: {
      width: "100%",
      backgroundColor: "#000000",
      marginBottom: 20,
    },
  }));

  const { data, isLoading, error, errorKind, isRefetching, refetch } = useCachedData<Game[]>(
    STORAGE_KEY,
    fetchLatestTrailers,
    [],
  );

  // Pull-to-refresh has to force past the TTL. The first run is skipped:
  // the hook's own mount effect already fetches, and calling refetch here
  // too would double the request on every screen open.
  const isFirstToken = useRef(true);
  useEffect(() => {
    if (isFirstToken.current) {
      isFirstToken.current = false;
      return;
    }
    refetch(true);
  }, [refreshToken, refetch]);

  const trailers = Array.isArray(data)
    ? data.filter((item) => !!getTrailerVideoId(item))
    : [];

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setIsAppActive(state === "active");
    });

    return () => subscription.remove();
  }, []);

  // Auto-play only while this screen is visible and the app is foregrounded.
  // This avoids pager work and timer wakeups while another tab is active.
  useEffect(() => {
    if (!isFocused || !isAppActive || playingVideoId || trailers.length <= 1) {
      return;
    }

    const interval = setInterval(() => {
      const next = (activeIndexRef.current + 1) % trailers.length;
      pagerRef.current?.setPage(next);
    }, AUTOPLAY_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [isFocused, isAppActive, playingVideoId, trailers.length]);

  const handlePageSelected = useCallback((e: { nativeEvent: { position: number } }) => {
    const idx = e.nativeEvent.position;
    activeIndexRef.current = idx;
    setActiveIndex(idx);
  }, []);

  const handlePressTrailer = useCallback((item: Game): void => {
    const videoId = getTrailerVideoId(item);
    if (videoId) setPlayingVideoId(videoId);
  }, []);

  const handleCloseModal = useCallback(() => setPlayingVideoId(null), []);

  if (isLoading) return <SkeletonSlideshow />;

  const hasError = !!error || trailers.length === 0;

  if (hasError) {
    const message = errorKind === "offline"
      ? t("common.noInternet")
      : error
        ? t("games.list.serverError")
        : t("games.list.noResults");
    return (
      <View style={styles.errorWrapper}>
        <ErrorState
          message={message}
          {...(error || errorKind !== "none" ? { onRetry: () => refetch(true) } : {})}
          retrying={isRefetching}
          showContactButton={errorKind !== "offline" && !!error}
        />
      </View>
    );
  }

  return (
    <>
      <View style={styles.swiperContainer}>
        <PagerView
          ref={pagerRef}
          style={styles.pager}
          initialPage={0}
          onPageSelected={handlePageSelected}
          overdrag
        >
          {trailers.map((item) => (
            <View key={String(item.id)}>
              <Slide item={item} onPress={handlePressTrailer} />
            </View>
          ))}
        </PagerView>

        <Pagination count={trailers.length} activeIndex={activeIndex} />
      </View>

      <Modal
        visible={!!playingVideoId}
        transparent
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleCloseModal} />
          <View style={styles.modalContent}>
            <View style={styles.videoContainer}>
              {/* Render the player (a full WebView) only while the modal is
                  open; a hidden Modal still mounts its children in the JS
                  tree, which spawned a WebView on every Home mount. */}
              {playingVideoId && (
                <YoutubePlayer height={250} play videoId={playingVideoId} />
              )}
            </View>
            {adsEnabled && (
              <BannerAd unitId={adUnitId} size={BannerAdSize.MEDIUM_RECTANGLE} />
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const SlideshowMemo = memo(Slideshow);
SlideshowMemo.displayName = "Slideshow";
export default SlideshowMemo;

// Styles
