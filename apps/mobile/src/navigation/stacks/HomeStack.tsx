import React, { memo, useMemo } from "react";
import type { ComponentType } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import CustomText from "@/src/components/CustomText";
import { useThemeColors } from "@/src/hooks/useTheme";
import { HomeScreen } from "@/src/features/home";
import { NewsDetailsScreen as NewsDetails } from "@/src/features/news";
import { GameDetailsScreen as GameDetails } from "@/src/features/games";
import { AIChatScreen } from "@/src/features/ai";
import { EventDetailsScreen } from "@/src/features/events";
import type { HomeStackParamList } from "../navigationTypes";
import { HIDDEN_HEADER_OPTIONS } from "../navigationOptions";

const HomeStackNav = createNativeStackNavigator<HomeStackParamList>();

const HomeGameDetailsScreen = GameDetails as unknown as ComponentType<
  NativeStackScreenProps<HomeStackParamList, "GameDetails">
>;

export const HomeStack = memo(() => {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const aiChatOptions = useMemo(
    () => ({
      headerShown: true,
      headerStyle: { backgroundColor: colors.background },
      headerTintColor: colors.text,
      headerTitle: () => (
        <CustomText style={{ fontSize: 18, fontWeight: "bold", color: colors.text }}>
          {t("aiChat.title")}
        </CustomText>
      ),
    }),
    [t, colors],
  );

  return (
    <HomeStackNav.Navigator id="HomeStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
      <HomeStackNav.Screen name="HomeScreen" component={HomeScreen} />
      <HomeStackNav.Screen name="NewsDetails" component={NewsDetails} />
      <HomeStackNav.Screen name="GameDetails" component={HomeGameDetailsScreen} />
      <HomeStackNav.Screen name="AIChatScreen" component={AIChatScreen} options={aiChatOptions} />
      <HomeStackNav.Screen name="EventDetailsScreen" component={EventDetailsScreen} />
    </HomeStackNav.Navigator>
  );
});
HomeStack.displayName = "HomeStack";
