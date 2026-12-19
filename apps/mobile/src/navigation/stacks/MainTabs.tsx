import React, { memo, useCallback, useEffect, useState } from "react";
import { View, StyleSheet } from "react-native";
import { Freeze } from "react-freeze";
import { getFocusedRouteNameFromRoute, useNavigationState } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";
import type { MaterialTopTabBarProps, MaterialTopTabNavigationOptions } from "@react-navigation/material-top-tabs";
import { useTranslation } from "react-i18next";
import * as Notifications from "expo-notifications";
import { BannerAd, BannerAdSize } from "@/src/components/AdBanner";
import { useAdsEnabled } from "@/src/hooks/useAdsEnabled";
import { adUnitId } from "../../constants/config";
import { logger } from "@/src/lib/logger";
import { runAfterInteractions } from "@/src/utils/runAfterInteractions";
import { useProfileBootstrap } from "@/src/features/social";
import LiquidGlassTabBar from "../LiquidGlassTabBar";
import type { MainTabParamList } from "../navigationTypes";
import { HomeStack } from "./HomeStack";
import { NewsStack } from "./NewsStack";
import { GamesStack } from "./GamesStack";
import { SocialStack } from "./SocialStack";
import { SettingsStack } from "./SettingsStack";

const Tab = createMaterialTopTabNavigator<MainTabParamList>();
const TAB_FREEZE_DISTANCE = 2;

const AdBanner = memo(() => {
  const adsEnabled = useAdsEnabled();
  if (!adsEnabled) return null;
  return (
    <View style={styles.adContainer}>
      <BannerAd unitId={adUnitId} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
    </View>
  );
});
AdBanner.displayName = "AdBanner";

function FreezeScene({ routeKey, children }: { routeKey: string; children: React.ReactNode }) {
  const distance = useNavigationState((state) => {
    const myIndex = state.routes.findIndex((route) => route.key === routeKey);
    return myIndex === -1 ? 0 : Math.abs(myIndex - state.index);
  });
  return <Freeze freeze={distance >= TAB_FREEZE_DISTANCE}>{children}</Freeze>;
}

const renderTabBar = (props: MaterialTopTabBarProps) => <LiquidGlassTabBar {...props} />;

export const MainAppTabs = memo(() => {
  const { t } = useTranslation();
  const [showAds, setShowAds] = useState<boolean>(false);
  useProfileBootstrap();

  useEffect(() => {
    const requestPermission = async (): Promise<void> => {
      const { status } = await Notifications.requestPermissionsAsync();
      if (__DEV__) {
        logger.debug(status === "granted" ? "[Notifications] Permission granted." : "[Notifications] Permission denied.");
      }
    };
    requestPermission();
    const task = runAfterInteractions(() => { setShowAds(true); });
    return () => task.cancel();
  }, []);

  const screenOptions = useCallback(
    ({ route }: { route: RouteProp<MainTabParamList, keyof MainTabParamList> }): MaterialTopTabNavigationOptions => {
      const routeName = route.name as keyof MainTabParamList;
      const focusedRouteName = getFocusedRouteNameFromRoute(route);
      const isBaseScreen = !focusedRouteName || focusedRouteName === "SocialScreen" || focusedRouteName === "HomeScreen" || focusedRouteName === "NewsScreen" || focusedRouteName === "GamesScreen" || focusedRouteName === "SettingsScreen";
      return {
        swipeEnabled: isBaseScreen,
        lazy: true,
        lazyPreloadDistance: 0,
        tabBarLabel: t(`navigation.tabs.${routeName.toLowerCase()}`),
      };
    },
    [t],
  );

  return (
    <>
      <Tab.Navigator id="MainTabs" tabBarPosition="bottom" screenOptions={screenOptions} tabBar={renderTabBar}>
        <Tab.Screen name="Home">{({ route }) => <FreezeScene routeKey={route.key}><HomeStack /></FreezeScene>}</Tab.Screen>
        <Tab.Screen name="News">{({ route }) => <FreezeScene routeKey={route.key}><NewsStack /></FreezeScene>}</Tab.Screen>
        <Tab.Screen name="Games">{({ route }) => <FreezeScene routeKey={route.key}><GamesStack /></FreezeScene>}</Tab.Screen>
        <Tab.Screen name="Social">{({ route }) => <FreezeScene routeKey={route.key}><SocialStack /></FreezeScene>}</Tab.Screen>
        <Tab.Screen name="Settings">{({ route }) => <FreezeScene routeKey={route.key}><SettingsStack /></FreezeScene>}</Tab.Screen>
      </Tab.Navigator>
      {showAds && <AdBanner />}
    </>
  );
});
MainAppTabs.displayName = "MainAppTabs";

const styles = StyleSheet.create({
  adContainer: { alignItems: "center", width: "100%" },
});