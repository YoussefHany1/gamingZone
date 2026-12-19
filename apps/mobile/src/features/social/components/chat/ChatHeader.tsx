import React from "react";
import { I18nManager, Pressable, View, type ImageStyle, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { ArrowLeft, MoreVertical, Users } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import AppImage from "@/src/components/AppImage";
import CustomText from "@/src/components/CustomText";
import IconButton from "@/src/components/IconButton";
import type { ThemeColors } from "@/src/constants/colors";

type Props = {
  colors: ThemeColors;
  headerName: string;
  headerPhotoURL?: string | null | undefined;
  isGroup: boolean;
  memberCount: number;
  presenceLabel: string;
  onBack: () => void;
  onPressTitle: () => void;
  onPressMenu: () => void;
  styles: {
    header: StyleProp<ViewStyle>;
    headerLtr: StyleProp<ViewStyle>;
    headerRtl: StyleProp<ViewStyle>;
    avatarRing: StyleProp<ViewStyle>;
    headerAvatar: StyleProp<ImageStyle>;
    headerText: StyleProp<ViewStyle>;
    headerName: StyleProp<TextStyle>;
    headerSubtitle: StyleProp<TextStyle>;
  };
};

export default function ChatHeader({
  colors,
  headerName,
  headerPhotoURL,
  isGroup,
  memberCount,
  presenceLabel,
  onBack,
  onPressTitle,
  onPressMenu,
  styles,
}: Props): React.ReactElement {
  const { t } = useTranslation();
  return (
    <View style={[styles.header, I18nManager.isRTL ? styles.headerRtl : styles.headerLtr]}>
      <IconButton feedback="opacity" onPress={onBack} accessibilityLabel={t("common.back")}>
        <ArrowLeft size={22} color={colors.text} />
      </IconButton>
      <Pressable
        style={({ pressed }) => [styles.avatarRing, pressed && { opacity: 0.85 }]}
        onPress={onPressTitle}
        disabled={!isGroup}
        android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: true, radius: 21 }}
        hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
        accessibilityRole="button"
        accessibilityLabel={headerName}
      >
        <AppImage
          source={headerPhotoURL ? { uri: headerPhotoURL } : require("@/assets/default_profile.webp")}
          style={styles.headerAvatar}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
          accessibilityIgnoresInvertColors
        />
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.headerText, pressed && { opacity: 0.85 }]}
        onPress={onPressTitle}
        disabled={!isGroup}
        android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
        accessibilityRole="button"
        accessibilityLabel={headerName}
      >
        <CustomText style={styles.headerName} numberOfLines={1}>{headerName}</CustomText>
        <CustomText style={styles.headerSubtitle}>
          {isGroup ? t("social.chats.groupMembers", { count: memberCount }) : presenceLabel}
        </CustomText>
      </Pressable>
      <IconButton variant="surface" size={38} onPress={onPressMenu} accessibilityLabel={isGroup ? t("social.chats.members") : t("social.chats.menu")}>
        {isGroup ? <Users size={18} color={colors.accentText} /> : <MoreVertical size={18} color={colors.textMuted} />}
      </IconButton>
    </View>
  );
}
