import React, { memo, useState, useEffect } from "react";
import { View, Pressable } from "react-native";
import CustomText from "@/src/components/CustomText";
import PressScale from "@/src/components/PressScale";
import { Star, Zap } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import { useAuthGateStore } from "@/src/store/useAuthGateStore";
import type { GameRatingSectionProps } from "./types";

const STARS = [1, 2, 3, 4, 5];

const STAR_STYLE = { paddingHorizontal: 6 } as const;

/**
 * Five-star rating widget. Guests see a sign-in CTA that triggers the auth gate.
 */
const GameRatingSection: React.FC<GameRatingSectionProps> = ({
  user,
  rating,
  onRate,
  xpOnFirstRating,
}) => {
  const colors = useThemeColors();
  const [localRating, setLocalRating] = useState(rating);
  const { t } = useTranslation();
  const openAuthGate = useAuthGateStore((s) => s.open);
  useEffect(() => { setLocalRating(rating); }, [rating]);
  const styles = useThemeStyles((c) => ({
    ratingSection: {
      backgroundColor: c.accentSurface,
      borderRadius: 16,
      padding: 20,
      marginVertical: 15,
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.accentBorder,
    },
    ratingTitle: {
      color: c.text,
      fontSize: 18,
      fontWeight: "bold",
      marginBottom: 12,
    },
    starsRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    ratingValueText: {
      color: c.textMuted,
      fontSize: 14,
      fontWeight: "600",
    },
    xpHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 8,
    },
    xpHintText: {
      color: c.accentText,
      fontSize: 12,
      fontWeight: "700",
    },
    signInBtn: {
      marginTop: 8,
      backgroundColor: c.accent,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 10,
    },
    signInText: {
      color: c.onAccent,
      fontWeight: "700",
      fontSize: 14,
    },
  }));

  if (!user || user.isAnonymous) {
    return (
      <View style={styles.ratingSection}>
        <CustomText style={styles.ratingTitle}>
          {t("games.details.rateThisGame") ?? "Rate this Game"}
        </CustomText>
        <CustomText style={styles.ratingValueText}>
          {t("common.loginRequired")}
        </CustomText>
        <PressScale style={styles.signInBtn} onPress={() => openAuthGate()}>
          <CustomText style={styles.signInText}>
            {t("common.authPrompt.signIn")}
          </CustomText>
        </PressScale>
      </View>
    );
  }

  return (
    <View style={styles.ratingSection}>
      <CustomText style={styles.ratingTitle}>
        {t("games.details.rateThisGame") ?? "Rate this Game"}
      </CustomText>
      <View style={styles.starsRow}>
        {STARS.map((star) => (
          <Pressable
            key={star}
            onPress={() => { const next = localRating === star ? 0 : star; setLocalRating(next); onRate(next); }}
            style={({ pressed }) => [STAR_STYLE, pressed && { opacity: 0.7 }]}
            hitSlop={{ top: 8, bottom: 8, left: 2, right: 2 }}
            android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: true, radius: 22 }}
            accessibilityRole="button"
            accessibilityLabel={t("games.details.rateStar", {
              star,
              defaultValue: `${star} of 5 stars`,
            })}
          >
            <Star
              size={32}
              color={colors.warning ?? "#f5a623"}
              fill={star <= localRating ? (colors.warning ?? "#f5a623") : "transparent"}
            />
          </Pressable>
        ))}
      </View>
      {localRating > 0 && (
        <CustomText style={styles.ratingValueText}>
          {t("games.details.yourRating") ?? "Your Rating"}: {localRating} / 5
        </CustomText>
      )}
      {localRating === 0 && xpOnFirstRating > 0 ? (
        <View style={styles.xpHint}>
          <Zap size={13} color={colors.accentText} />
          <CustomText style={styles.xpHintText}>
            {t("gamification.xpHint", { xp: xpOnFirstRating }) ??
              `+${xpOnFirstRating} XP for your first review`}
          </CustomText>
        </View>
      ) : null}
    </View>
  );
};

export default memo(GameRatingSection);
