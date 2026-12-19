import React, { memo, useMemo } from "react";
import type { ComponentType } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import CustomText from "@/src/components/CustomText";
import { useThemeColors } from "@/src/hooks/useTheme";
import { GamesScreen, GameDetailsScreen as GameDetails, GameNewsScreen } from "@/src/features/games";
import type { GamesStackParamList } from "../navigationTypes";
import { HIDDEN_HEADER_OPTIONS } from "../navigationOptions";

const GamesStackNav = createNativeStackNavigator<GamesStackParamList>();

const GamesGameDetailsScreen = GameDetails as unknown as ComponentType<
  NativeStackScreenProps<GamesStackParamList, "GameDetails">
>;
const GamesNewsScreenTyped = GameNewsScreen as unknown as ComponentType<
  NativeStackScreenProps<GamesStackParamList, "GameNewsScreen">
>;

export const GamesStack = memo(() => {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const gameNewsOptions = useMemo(
    () => ({
      headerShown: true,
      title: t("games.list.gamesNews.title"),
      headerStyle: { backgroundColor: colors.background },
      headerTintColor: colors.text,
      headerTitle: () => (
        <CustomText style={{ fontSize: 18, fontWeight: "bold", color: colors.text }}>
          {t("games.list.gamesNews.title")}
        </CustomText>
      ),
    }),
    [t, colors],
  );

  return (
    <GamesStackNav.Navigator id="GamesStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
      <GamesStackNav.Screen name="GamesScreen" component={GamesScreen} />
      <GamesStackNav.Screen name="GameDetails" component={GamesGameDetailsScreen} />
      <GamesStackNav.Screen name="GameNewsScreen" component={GamesNewsScreenTyped} options={gameNewsOptions} />
    </GamesStackNav.Navigator>
  );
});
GamesStack.displayName = "GamesStack";
