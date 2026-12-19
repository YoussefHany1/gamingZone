import type { ViewStyle } from "react-native";
import { View } from "react-native";
import { Image } from "expo-image";
import { NativeAdView, NativeAsset, NativeAssetType } from "react-native-google-mobile-ads";
import type { NativeAd } from "react-native-google-mobile-ads";
import { Gamepad2 } from "lucide-react-native";
import { useThemeColors } from "@/src/hooks/useTheme";
import CustomText from "../CustomText";
import type { useNativeAdStyles } from "./useNativeAdStyles";

type Props = {
  ad: NativeAd;
  style?: ViewStyle | undefined;
  t: (k: string) => string;
  styles: ReturnType<typeof useNativeAdStyles>;
};

export function SessionNativeAd({ ad, style, t, styles }: Props) {
  const colors = useThemeColors();
  return (
    <View style={[styles.sessionAdCard, style]}>
      <NativeAdView nativeAd={ad}>
        <View style={styles.sessionAdTop}>
          <View style={styles.sessionAdTile}>
            {ad.icon ? (
              <NativeAsset assetType={NativeAssetType.ICON}>
                <Image source={{ uri: ad.icon.url }} style={styles.sessionAdCover} contentFit="cover" cachePolicy="memory-disk" recyclingKey={ad.icon.url} />
              </NativeAsset>
            ) : (
              <Gamepad2 size={20} color={colors.accentText} />
            )}
          </View>
          <View style={styles.sessionAdInfo}>
            <View style={styles.sessionAdLabelRow}>
              <NativeAsset assetType={NativeAssetType.HEADLINE}>
                <CustomText style={styles.sessionAdHeadline} numberOfLines={1}>{ad.headline}</CustomText>
              </NativeAsset>
              <CustomText style={styles.badge}>{t("common.ad")}</CustomText>
            </View>
            {ad.body ? (
              <NativeAsset assetType={NativeAssetType.BODY}>
                <CustomText style={styles.sessionAdMeta} numberOfLines={2}>{ad.body}</CustomText>
              </NativeAsset>
            ) : null}
          </View>
        </View>
        {ad.callToAction ? (
          <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
            <CustomText style={styles.sessionAdCta} numberOfLines={1}>{ad.callToAction}</CustomText>
          </NativeAsset>
        ) : null}
      </NativeAdView>
    </View>
  );
}

export function ChatNativeAd({ ad, style, t, styles }: Props) {
  return (
    <View style={[styles.chatAdRow, style]}>
      <NativeAdView nativeAd={ad} style={styles.chatAdInner}>
        {ad.icon ? (
          <NativeAsset assetType={NativeAssetType.ICON}>
            <Image source={{ uri: ad.icon.url }} style={styles.chatAdIcon} contentFit="cover" cachePolicy="memory-disk" recyclingKey={ad.icon.url} />
          </NativeAsset>
        ) : (
          <View style={styles.chatAdIcon} />
        )}
        <View style={styles.chatAdBody}>
          <View style={styles.chatAdLabelRow}>
            <NativeAsset assetType={NativeAssetType.HEADLINE}>
              <CustomText style={styles.chatAdHeadline} numberOfLines={1}>{ad.headline}</CustomText>
            </NativeAsset>
            <CustomText style={styles.badge}>{t("common.ad")}</CustomText>
          </View>
          {ad.body ? (
            <NativeAsset assetType={NativeAssetType.BODY}>
              <CustomText style={styles.chatAdSnippet} numberOfLines={2}>{ad.body}</CustomText>
            </NativeAsset>
          ) : null}
          {ad.callToAction ? (
            <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
              <CustomText style={styles.chatAdCta} numberOfLines={1}>{ad.callToAction}</CustomText>
            </NativeAsset>
          ) : null}
        </View>
      </NativeAdView>
    </View>
  );
}

export function GridNativeAd({ ad, style, t, styles }: Props) {
  const image = ad.images?.[0];
  return (
    <View style={[styles.gridAdWrapper, style]}>
      <NativeAdView nativeAd={ad} style={styles.gridAdInner}>
        {image ? (
          <NativeAsset assetType={NativeAssetType.IMAGE}>
            <Image source={{ uri: image.url }} style={styles.gridAdImage} contentFit="cover" cachePolicy="memory-disk" recyclingKey={image.url} />
          </NativeAsset>
        ) : (
          <View style={styles.gridAdImageFallback}>
            {ad.icon ? (
              <NativeAsset assetType={NativeAssetType.ICON}>
                <Image source={{ uri: ad.icon.url }} style={styles.gridAdFallbackIcon} contentFit="contain" cachePolicy="memory-disk" recyclingKey={ad.icon.url} />
              </NativeAsset>
            ) : null}
          </View>
        )}
        <CustomText style={styles.gridAdBadge}>{t("common.ad")}</CustomText>
        <View style={styles.gridAdInfo}>
          <NativeAsset assetType={NativeAssetType.HEADLINE}>
            <CustomText style={styles.gridAdHeadline} numberOfLines={2}>{ad.headline}</CustomText>
          </NativeAsset>
          <View style={styles.gridAdInfoRow}>
            {ad.callToAction ? (
              <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
                <CustomText style={styles.gridAdCta}>{ad.callToAction}</CustomText>
              </NativeAsset>
            ) : null}
          </View>
        </View>
      </NativeAdView>
    </View>
  );
}

export function NewsNativeAd({ ad, style, t, styles, language }: Props & { language?: string | undefined }) {
  return (
    <View style={[language === "ar" ? { direction: "rtl" } : { direction: "ltr" }, styles.newsAdWrapper, style]}>
      <NativeAdView nativeAd={ad} style={styles.newsAdInner}>
        <View style={styles.newsTextContainer}>
          <NativeAsset assetType={NativeAssetType.HEADLINE}>
            <CustomText style={[styles.newsHeadline, language === "ar" ? { marginLeft: 8 } : { marginRight: 8 }]} numberOfLines={3}>{ad.headline}</CustomText>
          </NativeAsset>
          {ad.body ? (
            <NativeAsset assetType={NativeAssetType.BODY}>
              <CustomText style={styles.newsPar} numberOfLines={2}>{ad.body}..</CustomText>
            </NativeAsset>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
            {ad.callToAction ? (
              <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
                <CustomText style={styles.newsCtaText}>{ad.callToAction}</CustomText>
              </NativeAsset>
            ) : null}
          </View>
        </View>
        <View>
          {ad.icon ? (
            <NativeAsset assetType={NativeAssetType.ICON}>
              <Image source={{ uri: ad.icon.url }} style={styles.newsThumbnail} contentFit="cover" recyclingKey={ad.icon.url} />
            </NativeAsset>
          ) : (
            <View style={styles.newsIconPlaceholder} />
          )}
          <CustomText style={styles.newsWebsite}>{t("common.ad")}</CustomText>
        </View>
      </NativeAdView>
    </View>
  );
}

export function GameNativeAd({ ad, style, t, styles }: Props) {
  return (
    <View style={[styles.adWrapper, style]}>
      <NativeAdView nativeAd={ad} style={styles.adInner}>
        {ad.icon ? (
          <NativeAsset assetType={NativeAssetType.ICON}>
            <Image source={{ uri: ad.icon.url }} style={styles.adIcon} contentFit="cover" cachePolicy="memory-disk" recyclingKey={ad.icon.url} />
          </NativeAsset>
        ) : (
          <View style={styles.iconPlaceholder} />
        )}
        <View style={styles.adInfo}>
          <View style={styles.headlineRow}>
            <NativeAsset assetType={NativeAssetType.HEADLINE}>
              <CustomText style={styles.adHeadline} numberOfLines={1}>{ad.headline}</CustomText>
            </NativeAsset>
            <CustomText style={styles.badge}>{t("common.ad")}</CustomText>
          </View>
          {ad.body ? (
            <NativeAsset assetType={NativeAssetType.BODY}>
              <CustomText style={styles.adBody} numberOfLines={2}>{ad.body}</CustomText>
            </NativeAsset>
          ) : null}
          {ad.callToAction ? (
            <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
              <CustomText style={styles.ctaButtonText}>{ad.callToAction}</CustomText>
            </NativeAsset>
          ) : null}
        </View>
      </NativeAdView>
    </View>
  );
}
