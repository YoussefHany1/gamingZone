import React, { useState, useEffect, useCallback, useMemo, memo } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { runAfterInteractions } from "@/src/utils/runAfterInteractions";
import CustomText from "@/src/components/CustomText";
import LiquidGlassTabBar from "./LiquidGlassTabBar";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import {
  getFocusedRouteNameFromRoute,
  useNavigationState,
} from "@react-navigation/native";
import type { NavigatorScreenParams } from "@react-navigation/native";
import { Freeze } from "react-freeze";
import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";
import type {
  MaterialTopTabNavigationOptions,
  MaterialTopTabBarProps,
  MaterialTopTabScreenProps,
} from "@react-navigation/material-top-tabs";
import { CirclePlus } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { BannerAd, BannerAdSize } from "@/src/components/AdBanner";
import { useAdsEnabled } from "@/src/hooks/useAdsEnabled";
import * as Notifications from "expo-notifications";
import { useThemeColors } from "@/src/hooks/useTheme";
import { adUnitId } from "../constants/config";
import { HomeScreen } from "@/src/features/home";
import { NewsScreen, NewsDetailsScreen as NewsDetails } from "@/src/features/news";
import {
  GamesScreen,
  GameDetailsScreen as GameDetails,
  GameNewsScreen,
} from "@/src/features/games";
import {
  SettingsScreen,
  NotificationScreen as NotificationSettings,
  ProfileScreen as Profile,
  EditProfileScreen,
  LanguageSelectScreen as LanguageScreen,
  ThemeScreen,
  ContactScreen,
  BlockedUsersScreen,
} from "@/src/features/settings";
import PcSpecsScreen from "@/src/features/pcSpecs/screens/PcSpecsScreen";
import { UserGamesScreen, UserListsScreen } from "@/src/features/lists";
import { AchievementsScreen } from "@/src/features/gamification";
import AdminDashboardScreen from "@/src/features/admin/screens/AdminDashboardScreen";
import AdminUserDetailScreen from "@/src/features/admin/screens/AdminUserDetailScreen";
import { AIChatScreen } from "@/src/features/ai";
import { EventDetailsScreen } from "@/src/features/events";
import {
  ChatScreen,
  SocialScreen,
  UserProfileScreen,
  useProfileBootstrap,
} from "@/src/features/social";
import { LoginScreen, RegisterScreen, ForgotPasswordScreen } from "@/src/features/auth";
import type { GamingEvent } from "@/src/types/sharedTypes";
import { logger } from "@/src/lib/logger";
import { ErrorBoundary } from "@/src/components/ErrorBoundary";

// Navigator Param Lists

export type HomeStackParamList = {
  HomeScreen: undefined;
  NewsDetails: { id: string } | undefined;
  AIChatScreen: undefined;
  EventDetailsScreen: { event: GamingEvent };
  GameDetails: { gameID: number | string; claimUrl?: string; store?: string };
};

export type NewsStackParamList = {
  NewsScreen: undefined;
  NewsDetails: { id: string } | undefined;
};

export type GamesStackParamList = {
  GamesScreen: { focusSearch?: number } | undefined;
  GameDetails: { gameID: number | string; claimUrl?: string; store?: string };
  GameNewsScreen: { gameName?: string; apiUrl?: string; source?: string } | undefined;
};

export type SettingsStackParamList = {
  SettingsScreen: undefined;
  NotificationSettings: undefined;
  Profile: undefined;
  EditProfile: undefined;
  UserProfile: { uid?: string; handle?: string } | undefined;
  UserGamesScreen: { listId: string; listName: string; ownerId?: string };
  LanguageScreen: undefined;
  ThemeScreen: undefined;
  GameDetails: { gameID: number | string; claimUrl?: string; store?: string };
  ContactScreen: undefined;
  UserListsScreen: undefined;
  Achievements: undefined;
  PcSpecsScreen: undefined;
  BlockedUsersScreen: undefined;
  AdminDashboard: undefined;
  AdminUserDetail: { uid: string };
};

export type MainTabParamList = {
  Home: undefined;
  News: undefined;
  Games: undefined;
  Settings: undefined;
  // Nested params (SocialStack) so notification-tap handlers can deep-navigate,
  // e.g. MainApp → Social → ChatScreen from a session reminder tap.
  Social: NavigatorScreenParams<SocialStackParamList> | undefined;
};

export type AuthStackParamList = {
  Register: undefined;
  Login: undefined;
  ForgotPassword: undefined;
};

export type SocialStackParamList = {
  SocialScreen: undefined;
  ChatScreen: { conversationId: string };
  UserProfile: { uid?: string; handle?: string } | undefined;
};

//  Navigators
const HomeStackNav = createNativeStackNavigator<HomeStackParamList>();
const NewsStackNav = createNativeStackNavigator<NewsStackParamList>();
const GamesStackNav = createNativeStackNavigator<GamesStackParamList>();
const SettingsStackNav = createNativeStackNavigator<SettingsStackParamList>();
const SocialStackNav = createNativeStackNavigator<SocialStackParamList>();
const AuthStackNav = createNativeStackNavigator<AuthStackParamList>();
const Tab = createMaterialTopTabNavigator<MainTabParamList>();

// Shared Screen Options
const HIDDEN_HEADER_OPTIONS = {
  headerShown: false,
  animation: "slide_from_right",
  // Screens covered by the one on top stop re-rendering (react-freeze), so a
  // theme change repaints only what the user can actually see.
  freezeOnBlur: true,
  // Enable Android back gesture for native stack screens
  gestureEnabled: true,
} as const;

function useSettingsHeaderOptions(): NativeStackNavigationOptions {
  const colors = useThemeColors();
  return useMemo(
    () => ({
      headerStyle: { backgroundColor: colors.background },
      headerTintColor: colors.text,
      headerTitle: ({ children }: { children: string }) => (
        <CustomText style={{ fontSize: 18, fontWeight: "bold", color: colors.text }}>
          {children}
        </CustomText>
      ),
      animation: "slide_from_right",
      freezeOnBlur: true,
    }),
    [colors],
  );
}

// BannerAd wrapper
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

// Internal Stack Navigators

const HomeStack = memo(() => {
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
    <ErrorBoundary sectionLabel="Home">
      <HomeStackNav.Navigator id="HomeStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
        <HomeStackNav.Screen name="HomeScreen" component={HomeScreen} />
        <HomeStackNav.Screen name="NewsDetails" component={NewsDetails} />
        <HomeStackNav.Screen name="GameDetails" component={GameDetails} />
        <HomeStackNav.Screen
          name="AIChatScreen"
          component={AIChatScreen}
          options={aiChatOptions}
        />
        <HomeStackNav.Screen name="EventDetailsScreen" component={EventDetailsScreen} />
      </HomeStackNav.Navigator>
    </ErrorBoundary>
  );
});
HomeStack.displayName = "HomeStack";

const NewsStack = memo(() => (
  <ErrorBoundary sectionLabel="News">
    <NewsStackNav.Navigator id="NewsStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
      <NewsStackNav.Screen name="NewsScreen" component={NewsScreen} />
      <NewsStackNav.Screen name="NewsDetails" component={NewsDetails} />
    </NewsStackNav.Navigator>
  </ErrorBoundary>
));
NewsStack.displayName = "NewsStack";

const GamesStack = memo(() => {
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
    <ErrorBoundary sectionLabel="Games">
      <GamesStackNav.Navigator id="GamesStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
        <GamesStackNav.Screen name="GamesScreen" component={GamesScreen} />
        <GamesStackNav.Screen name="GameDetails" component={GameDetails} />
        <GamesStackNav.Screen
          name="GameNewsScreen"
          component={GameNewsScreen}
          options={gameNewsOptions}
        />
      </GamesStackNav.Navigator>
    </ErrorBoundary>
  );
});
GamesStack.displayName = "GamesStack";

const SocialStack = memo(() => {
  const { t } = useTranslation();
  return (
    <ErrorBoundary sectionLabel="Social">
      <SocialStackNav.Navigator id="SocialStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
        <SocialStackNav.Screen name="SocialScreen" component={SocialScreen} />
        <SocialStackNav.Screen name="ChatScreen" component={ChatScreen} />
        <SocialStackNav.Screen
          name="UserProfile"
          component={UserProfileScreen}
          options={{ title: t("social.profile.title"), headerShown: true }}
        />
      </SocialStackNav.Navigator>
    </ErrorBoundary>
  );
});
SocialStack.displayName = "SocialStack";

const SettingsStack = memo(() => {
  const { t } = useTranslation();
  const settingsHeaderOptions = useSettingsHeaderOptions();
  const colors = useThemeColors();
  const screenTitles = useMemo(
    () => ({
      notificationSettings: {
        title: t("navigation.titles.notificationSettings"),
      },
      profile: { title: t("navigation.titles.profile") },
      editProfile: { title: t("navigation.titles.accountSettings") },
      userGames: { title: t("navigation.titles.gamesList") },
      language: { title: t("settings.menu.changeLanguage") },
      theme: { title: t("settings.theme.title") },
      contact: { title: t("settings.contact.title") },
      userLists: { title: t("navigation.titles.myLists") },
      achievements: { title: t("gamification.achievementsTitle") },
      pcSpecs: { title: t("navigation.titles.pcSpecs") },
      userProfile: { title: t("social.profile.title") },
      blockedUsers: { title: t("social.blockedUsers.title") },
      adminDashboard: { title: t("navigation.titles.adminDashboard") },
      adminUserDetail: { title: t("navigation.titles.adminUserDetail") },
    }),
    [t],
  );

  return (
    <ErrorBoundary sectionLabel="Settings">
      <SettingsStackNav.Navigator id="SettingsStack" screenOptions={settingsHeaderOptions}>
        <SettingsStackNav.Screen
          name="SettingsScreen"
          component={SettingsScreen}
          options={HIDDEN_HEADER_OPTIONS}
        />
        <SettingsStackNav.Screen
          name="NotificationSettings"
          component={NotificationSettings}
          options={screenTitles.notificationSettings}
        />
        <SettingsStackNav.Screen
          name="Profile"
          component={Profile}
          options={screenTitles.profile}
        />
        <SettingsStackNav.Screen
          name="EditProfile"
          component={EditProfileScreen}
          options={screenTitles.editProfile}
        />
        <SettingsStackNav.Screen
          name="UserProfile"
          component={UserProfileScreen}
          options={screenTitles.userProfile}
        />
        <SettingsStackNav.Screen
          name="UserGamesScreen"
          component={UserGamesScreen}
          options={({ navigation: nav, route }) => ({
            title:
              (route.params as { listName?: string } | undefined)?.listName ??
              screenTitles.userGames.title,
            headerRight: () => (
              <Pressable
                onPress={() => nav.getParent()?.navigate("Games")}
                style={({ pressed }) => [
                  {
                    marginRight: 4,
                    padding: 10,
                    minWidth: 48,
                    minHeight: 48,
                    alignItems: "center",
                    justifyContent: "center",
                  },
                  pressed && { opacity: 0.85 },
                ]}
                android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
                accessibilityRole="button"
                accessibilityLabel={t("lists.addGame")}
              >
                <CirclePlus size={28} color={colors.text} />
              </Pressable>
            ),
          })}
        />
        <SettingsStackNav.Screen
          name="LanguageScreen"
          component={LanguageScreen}
          options={screenTitles.language}
        />
        <SettingsStackNav.Screen
          name="ThemeScreen"
          component={ThemeScreen}
          options={screenTitles.theme}
        />
        <SettingsStackNav.Screen
          name="GameDetails"
          component={GameDetails}
          options={HIDDEN_HEADER_OPTIONS}
        />
        <SettingsStackNav.Screen
          name="ContactScreen"
          component={ContactScreen}
          options={screenTitles.contact}
        />
        <SettingsStackNav.Screen
          name="UserListsScreen"
          component={UserListsScreen}
          options={screenTitles.userLists}
        />
        <SettingsStackNav.Screen
          name="Achievements"
          component={AchievementsScreen}
          options={screenTitles.achievements}
        />
        <SettingsStackNav.Screen
          name="PcSpecsScreen"
          component={PcSpecsScreen}
          options={screenTitles.pcSpecs}
        />
        <SettingsStackNav.Screen
          name="BlockedUsersScreen"
          component={BlockedUsersScreen}
          options={screenTitles.blockedUsers}
        />
        <SettingsStackNav.Screen
          name="AdminDashboard"
          component={AdminDashboardScreen}
          options={screenTitles.adminDashboard}
        />
        <SettingsStackNav.Screen
          name="AdminUserDetail"
          component={AdminUserDetailScreen}
          options={screenTitles.adminUserDetail}
        />
      </SettingsStackNav.Navigator>
    </ErrorBoundary>
  );
});
SettingsStack.displayName = "SettingsStack";

// Main Tab Navigator with Swipe (MaterialTopTabs)

/**
 * How many tabs away a scene must be before it is frozen.
 *
 * Frozen scenes skip React entirely when the theme changes, so only the tab
 * you are on (and its neighbours) repaint. The threshold is 2, not 1, because
 * a scene at distance 1 is the page you swipe to: freezing it would blank it
 * out for the whole gesture. Setting this to 1 skips one more stack per theme
 * change at the cost of showing the incoming page's background until the
 * swipe settles.
 */
const TAB_FREEZE_DISTANCE = 2;

/**
 * Freezes a tab's whole stack while it is more than `TAB_FREEZE_DISTANCE`
 * tabs away from the focused one. `react-freeze` keeps the subtree mounted
 * (scroll positions and component state survive) but stops it from
 * re-rendering, and catches up with the current store state the moment it
 * comes back into range.
 */
function FreezeScene({
  routeKey,
  children,
}: {
  routeKey: string;
  children: React.ReactNode;
}) {
  const distance = useNavigationState((state) => {
    const myIndex = state.routes.findIndex((route) => route.key === routeKey);
    return myIndex === -1 ? 0 : Math.abs(myIndex - state.index);
  });

  return <Freeze freeze={distance >= TAB_FREEZE_DISTANCE}>{children}</Freeze>;
}

// Stable render function for the tab bar so navigator re-renders don't create a
// new element identity for it on every pass.
const renderTabBar = (props: MaterialTopTabBarProps) => <LiquidGlassTabBar {...props} />;

export const MainAppTabs = memo(() => {
  const { t } = useTranslation();
  const [showAds, setShowAds] = useState<boolean>(false);

  // Every signed-in account must own a profile + handle before the social tab
  // exists. Runs once per session; a no-op after the first bootstrap.
  useProfileBootstrap();

  useEffect(() => {
    const requestPermission = async (): Promise<void> => {
      const { status } = await Notifications.requestPermissionsAsync();
      if (__DEV__) {
        logger.debug(
          status === "granted"
            ? "[Notifications] Permission granted."
            : "[Notifications] Permission denied.",
        );
      }
    };
    requestPermission();
    const task = runAfterInteractions(() => {
      setShowAds(true);
    });
    return () => task.cancel();
  }, []);

  const screenOptions = useCallback(
    ({ route }: MaterialTopTabScreenProps<MainTabParamList>): MaterialTopTabNavigationOptions => {
      const routeName = route.name as keyof MainTabParamList;
      const focusedRouteName = getFocusedRouteNameFromRoute(route);

      // Only enable swipe on the main screens of each tab
      const isBaseScreen =
        !focusedRouteName ||
        focusedRouteName === "SocialScreen" ||
        focusedRouteName === "HomeScreen" ||
        focusedRouteName === "NewsScreen" ||
        focusedRouteName === "GamesScreen" ||
        focusedRouteName === "SettingsScreen";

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
      <Tab.Navigator
        id="MainTabs"
        tabBarPosition="bottom"
        screenOptions={screenOptions}
        tabBar={renderTabBar}
      >
        <Tab.Screen name="Home">
          {({ route }) => (
            <FreezeScene routeKey={route.key}>
              <HomeStack />
            </FreezeScene>
          )}
        </Tab.Screen>
        <Tab.Screen name="News">
          {({ route }) => (
            <FreezeScene routeKey={route.key}>
              <NewsStack />
            </FreezeScene>
          )}
        </Tab.Screen>
        <Tab.Screen name="Games">
          {({ route }) => (
            <FreezeScene routeKey={route.key}>
              <GamesStack />
            </FreezeScene>
          )}
        </Tab.Screen>
        <Tab.Screen name="Social">
          {({ route }) => (
            <FreezeScene routeKey={route.key}>
              <SocialStack />
            </FreezeScene>
          )}
        </Tab.Screen>
        <Tab.Screen name="Settings">
          {({ route }) => (
            <FreezeScene routeKey={route.key}>
              <SettingsStack />
            </FreezeScene>
          )}
        </Tab.Screen>
      </Tab.Navigator>

      {showAds && <AdBanner />}
    </>
  );
});
MainAppTabs.displayName = "MainAppTabs";

// Auth Stack

export const AuthStack = memo(() => (
  <ErrorBoundary sectionLabel="Auth">
    <AuthStackNav.Navigator id="AuthStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
      <AuthStackNav.Screen name="Register" component={RegisterScreen} />
      <AuthStackNav.Screen name="Login" component={LoginScreen} />
      <AuthStackNav.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </AuthStackNav.Navigator>
  </ErrorBoundary>
));
AuthStack.displayName = "AuthStack";

const styles = StyleSheet.create({
  adContainer: {
    alignItems: "center",
    width: "100%",
  },
});
