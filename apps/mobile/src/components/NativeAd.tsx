import { useState, useEffect, memo } from "react";
import type { ViewStyle } from "react-native";
import { View, ActivityIndicator } from "react-native";
import { NativeAd } from "react-native-google-mobile-ads";
import { useThemeColors } from "@/src/hooks/useTheme";
import { nativeAdUnitId } from "../constants/config";
import { useAdsEnabled } from "../hooks/useAdsEnabled";
import { useDeferredReady } from "../hooks/useDeferredReady";
import { t } from "i18next";
import { logger } from "@/src/lib/logger";
import { useNativeAdStyles } from "./nativeAd/useNativeAdStyles";
import {
  ChatNativeAd,
  GameNativeAd,
  GridNativeAd,
  NewsNativeAd,
  SessionNativeAd,
} from "./nativeAd/NativeAdVariants";

export type NativeAdVariant = "game" | "news" | "grid" | "chat" | "session";

interface NativeAdComponentProps {
  style?: ViewStyle;
  variant?: NativeAdVariant;
  language?: string;
}

export const NativeAdComponent = memo<NativeAdComponentProps>(
  ({ style, variant = "game", language }) => {
    const adsEnabled = useAdsEnabled();
    // Ads must never paint on the first frame; the social list also relies on
    // the chat variant returning `null` while idle/loading/error so the
    // FlashList rows do not jump around.
    const isReady = useDeferredReady();
    const colors = useThemeColors();
    const styles = useNativeAdStyles();
    const [ad, setAd] = useState<NativeAd | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<boolean>(false);

    useEffect(() => {
      if (!adsEnabled) {
        setAd(null);
        setLoading(true);
        setError(false);
        return;
      }

      let isMounted = true;
      let loadedAdRef: NativeAd | null = null;

      NativeAd.createForAdRequest(nativeAdUnitId)
        .then((loadedAd) => {
          if (isMounted) {
            loadedAdRef = loadedAd;
            setAd(loadedAd);
            setLoading(false);
          } else {
            loadedAd.destroy();
          }
        })
        .catch((err) => {
          logger.error("[NativeAd] Failed to load native ad:", err);
          if (isMounted) {
            setError(true);
            setLoading(false);
          }
        });

      return () => {
        isMounted = false;
        if (loadedAdRef) {
          loadedAdRef.destroy();
        }
      };
    }, [adsEnabled]);

    if (!adsEnabled || !isReady) return null;

    if (loading) {
      if (variant === "grid") {
        return (
          <View style={[styles.gridAdWrapper, style]}>
            <View style={styles.gridAdImageFallback}>
              <ActivityIndicator size="small" color={colors.accentText} />
            </View>
          </View>
        );
      }
      if (variant === "chat" || variant === "session") return null;
      return (
        <View
          style={[
            variant === "news" ? styles.newsAdWrapper : styles.loadingContainer,
            style,
          ]}
        >
          <ActivityIndicator size="small" color={colors.accentText} />
        </View>
      );
    }

    if (error || !ad) return null;
    if (variant === "session")
      return <SessionNativeAd ad={ad} style={style} t={t} styles={styles} />;
    if (variant === "chat")
      return <ChatNativeAd ad={ad} style={style} t={t} styles={styles} />;
    if (variant === "grid")
      return <GridNativeAd ad={ad} style={style} t={t} styles={styles} />;
    if (variant === "news")
      return (
        <NewsNativeAd ad={ad} style={style} t={t} styles={styles} language={language} />
      );
    return <GameNativeAd ad={ad} style={style} t={t} styles={styles} />;
  },
);

NativeAdComponent.displayName = "NativeAdComponent";
