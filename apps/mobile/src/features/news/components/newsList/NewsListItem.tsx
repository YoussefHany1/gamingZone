import { memo, useCallback, useMemo, useRef } from "react";
import { Pressable, View } from "react-native";
import { intervalToDuration } from "date-fns";
import CustomText from "@/src/components/CustomText";
import AppImage from "@/src/components/AppImage";
import { NativeAdComponent } from "@/src/components/NativeAd";
import { getArticleSummary } from "@gaming-zone/utils";
import { badgePlatformsOf } from "../../lib/articlePlatforms";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import type { Article, NewsItemProps } from "../../types";

export const NewsListItem = memo(function NewsListItem({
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
    website: {
      position: "absolute",
      bottom: 5,
      left: 15,
      fontSize: 10,
      marginTop: 8,
      color: c.text,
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

  const summary = getArticleSummary(item, language ?? "en") || item.description || "";
  const platforms = badgePlatformsOf(item);
  void platforms;

  return (
    <View
      style={[
        styles.container,
        language === "ar" ? { direction: "rtl" } : { direction: "ltr" },
      ]}
    >
      <Pressable
        style={({ pressed }) => [styles.NewsContainer, pressed && { opacity: 0.85 }]}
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